import { z } from "zod";
import ServiceRequest from "../models/ServiceRequest.js";
import Equipment from "../models/Equipment.js";
import User from "../models/User.js";
import DiagnosisReport from "../models/DiagnosisReport.js";
import Quotation from "../models/Quotation.js";
import PartCatalog from "../models/PartCatalog.js";
import PartInstallation from "../models/PartInstallation.js";
import CompletionReport from "../models/CompletionReport.js";
import Invoice from "../models/Invoice.js";
import { checkHourMeterMaintenanceReminders } from "./equipmentController.js";
import { deductStock, reserveStock, withOptionalTransaction } from "../services/inventoryService.js";
import { notifyRoles, notifyUser } from "../services/notificationService.js";
import { nextSequence } from "../models/Counter.js";
import { getManagerCategoryFilter } from "../middleware/auth.js";
import { getSystemSettings } from "../services/settingsService.js";
import { recordAudit } from "../services/auditService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";

function isWithinEmergencyHours(startHHMM, endHHMM) {
  const dhakaNow = new Date(
    new Date().toLocaleString("en-US", { timeZone: "Asia/Dhaka" })
  );
  const mins = dhakaNow.getHours() * 60 + dhakaNow.getMinutes();
  const [sh, sm] = startHHMM.split(":").map(Number);
  const [eh, em] = endHHMM.split(":").map(Number);
  return mins >= sh * 60 + sm && mins <= eh * 60 + em;
}

function transitionStatus(sr, nextStatus, user, note = "") {
  sr.status = nextStatus;
  sr.statusHistory.push({
    status: nextStatus,
    changedBy: user._id,
    changedAt: new Date(),
    note,
  });
}

// --- Customer: Create Booking (FR-13 to FR-20, FR-56, BR-20) ---
export const createBooking = asyncHandler(async (req, res) => {
  const idempotencyKey = req.get("Idempotency-Key") || undefined;
  if (idempotencyKey) {
    const existing = await ServiceRequest.findOne({
      customerId: req.user._id,
      idempotencyKey,
    });
    if (existing) return res.status(200).json({ success: true, booking: existing });
  }

  const data = z
    .object({
      equipmentId: z.string(),
      serviceType: z.enum([
        "installation",
        "maintenance",
        "monthly_maintenance",
        "yearly_maintenance",
        "repair",
        "inspection",
        "load_test",
      ]),
      bookingType: z.enum(["scheduled", "emergency"]),
      priority: z.enum(["Low", "Normal", "High", "Emergency"]).optional(),
      problemDescription: z.string().trim().min(10, "Describe the issue in at least 10 characters"),
      address: z.string().trim().min(5, "Service address is required"),
      scheduledAt: z.string().datetime().optional(),
    })
    .parse(req.body);

  const eq = await Equipment.findOne({
    _id: data.equipmentId,
    ownerId: req.user._id,
    isArchived: false,
  });
  if (!eq) throw new AppError("Equipment not found", 404);

  if (data.serviceType === "load_test" && eq.category !== "Generator") {
    throw new AppError("Load test is available only for Generator equipment", 400);
  }

  const settings = await getSystemSettings();

  if (data.bookingType === "emergency") {
    if (!isWithinEmergencyHours(settings.emergencyStartHour, settings.emergencyEndHour)) {
      throw new AppError(
        `Emergency bookings are accepted only between ${settings.emergencyStartHour} and ${settings.emergencyEndHour} (Asia/Dhaka). Please choose a Scheduled slot.`,
        400
      );
    }
  } else if (!data.scheduledAt) {
    throw new AppError("Preferred date and time is required for scheduled bookings", 400);
  }

  const seq = await nextSequence("serviceRequest");
  const requestId = `GF-${String(seq).padStart(6, "0")}`;
  const visitFeeAmount =
    data.bookingType === "emergency"
      ? settings.emergencyVisitFee
      : settings.scheduledVisitFee;

  const booking = await ServiceRequest.create({
    requestId,
    customerId: req.user._id,
    equipmentId: eq._id,
    category: eq.category,
    serviceType: data.serviceType,
    priority: data.priority || (data.bookingType === "emergency" ? "Emergency" : "Normal"),
    bookingType: data.bookingType,
    status: "Submitted",
    address: data.address,
    problemDescription: data.problemDescription,
    scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : new Date(),
    visitFeeAmount,
    idempotencyKey,
    statusHistory: [
      { status: "Submitted", changedBy: req.user._id, changedAt: new Date(), note: "Booking created" },
    ],
  });

  await notifyRoles({
    roles: eq.category === "AC" ? ["ac_manager", "super_admin"] : ["generator_manager", "super_admin"],
    type: "NEW_SERVICE_REQUEST",
    title: `New Service Request ${requestId}`,
    message: `${req.user.name} submitted a ${data.bookingType} ${data.serviceType} request for ${eq.brand} ${eq.model}.`,
    relatedRequestId: booking._id,
  });

  res.status(201).json({ success: true, booking });
});

// --- Customer: Submit Visit Fee TrxID (FR-56, FR-58) ---
export const submitVisitFeePayment = asyncHandler(async (req, res) => {
  const data = z
    .object({
      trxId: z.string().trim().min(4, "Valid TrxID is required").max(60),
      senderNumber: z.string().trim().min(7, "Sender number is required").max(25),
      method: z.enum(["bKash", "Nagad"]).default("bKash"),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findOne({
    _id: req.params.id,
    customerId: req.user._id,
  });
  if (!sr) throw new AppError("Booking not found", 404);

  const duplicate = await ServiceRequest.findOne({
    "visitFeePayment.trxId": data.trxId,
    _id: { $ne: sr._id },
  });
  if (duplicate) {
    throw new AppError("This TrxID has already been used for another booking", 409);
  }

  sr.visitFeePayment = {
    method: data.method,
    trxId: data.trxId,
    senderNumber: data.senderNumber,
    status: "pending_verification",
    verifiedBy: null,
    verifiedAt: null,
    rejectionReason: "",
  };
  await sr.save();
  res.json({ success: true, booking: sr });
});

// --- List & Get Requests (Role & Category Scoped, BR-03 to BR-05, BR-21) ---
export const listRequests = asyncHandler(async (req, res) => {
  const filter = { isArchived: false };
  if (req.user.role === "customer") {
    filter.customerId = req.user._id;
  } else if (req.user.role === "technician") {
    filter.assignedTechnicianId = req.user._id;
  } else {
    const scope = getManagerCategoryFilter(req.user);
    if (scope) filter.category = scope;
  }

  if (req.query.status) filter.status = req.query.status;

  // FR-26: Emergency requests listed first
  const requests = await ServiceRequest.find(filter)
    .populate("equipmentId", "category brand model capacity location")
    .populate("assignedTechnicianId", "name techAvailability")
    .sort({ bookingType: 1, createdAt: -1 }); // "emergency" < "scheduled" alphabetically

  res.json({ success: true, requests });
});

export const getRequestById = asyncHandler(async (req, res) => {
  const sr = await ServiceRequest.findById(req.params.id)
    .populate("equipmentId", "category brand model capacity location warrantyDetails")
    .populate("customerId", "name phone email address")
    .populate("assignedTechnicianId", "name phone techAvailability");

  if (!sr) throw new AppError("Service request not found", 404);

  if (req.user.role === "customer" && !sr.customerId._id.equals(req.user._id)) {
    throw new AppError("Forbidden", 403);
  }
  if (
    req.user.role === "technician" &&
    (!sr.assignedTechnicianId || !sr.assignedTechnicianId._id.equals(req.user._id))
  ) {
    throw new AppError("Forbidden", 403);
  }
  const scope = getManagerCategoryFilter(req.user);
  if (scope && sr.category !== scope) {
    throw new AppError("Forbidden: outside your equipment category", 403);
  }

  const obj = sr.toObject();

  // Attach the job's reports so the customer and staff can read them
  const [diagnosis, quotation, completionReport, invoices] = await Promise.all([
    DiagnosisReport.findOne({ requestId: sr._id }).lean(),
    Quotation.findOne({ requestId: sr._id }).sort({ createdAt: -1 }).lean(),
    CompletionReport.findOne({ requestId: sr._id }).lean(),
    Invoice.find({ requestId: sr._id }).sort({ createdAt: -1 }).lean(),
  ]);
  obj.diagnosis = diagnosis;
  obj.quotation = quotation;
  obj.completionReport = completionReport;
  obj.invoices = invoices;

  // BR-21: Technician sees customer phone ONLY while job is active (Assigned..Completed)
  if (req.user.role === "technician") {
    const activeStatuses = ["Assigned", "Inspecting", "Quote Sent", "In Progress", "Pending", "Completed"];
    if (!activeStatuses.includes(sr.status)) {
      obj.customerId.phone = "[Hidden]";
    }
  }

  res.json({ success: true, booking: obj });
});

// --- Manager: Verify Visit Fee & Approve/Reject (FR-27, FR-57, BR-15) ---
export const verifyVisitFee = asyncHandler(async (req, res) => {
  const { status, rejectionReason } = z
    .object({
      status: z.enum(["verified", "rejected"]),
      rejectionReason: z.string().trim().optional(),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findById(req.params.id);
  if (!sr) throw new AppError("Service request not found", 404);

  const scope = getManagerCategoryFilter(req.user);
  if (scope && sr.category !== scope) throw new AppError("Forbidden", 403);

  sr.visitFeePayment.status = status;
  sr.visitFeePayment.verifiedBy = req.user._id;
  sr.visitFeePayment.verifiedAt = new Date();
  sr.visitFeePayment.rejectionReason = status === "rejected" ? rejectionReason || "Rejected" : "";
  await sr.save();

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: "VISIT_FEE_VERIFIED",
    entityType: "ServiceRequest",
    entityId: sr.requestId,
    newValues: { status },
    isSuperAdminOverride: req.user.role === "super_admin",
    ip: req.ip || "",
  });

  res.json({ success: true, booking: sr });
});

export const reviewRequest = asyncHandler(async (req, res) => {
  const { action, scheduledAt, estimatedDurationMinutes, reason } = z
    .object({
      action: z.enum(["under_review", "approve", "reject", "reopen"]),
      scheduledAt: z.string().datetime().optional(),
      estimatedDurationMinutes: z.number().int().min(15).max(480).optional(),
      reason: z.string().trim().optional(),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findById(req.params.id);
  if (!sr) throw new AppError("Service request not found", 404);
  const scope = getManagerCategoryFilter(req.user);
  if (scope && sr.category !== scope) throw new AppError("Forbidden", 403);

  if (action === "under_review" && sr.status === "Submitted") {
    transitionStatus(sr, "Under Review", req.user, reason || "Opened for review");
  } else if (action === "approve" && ["Submitted", "Under Review"].includes(sr.status)) {
    if (sr.visitFeePayment?.status !== "verified") {
      throw new AppError("Visit fee must be verified before approving (BR-15)", 400);
    }
    if (scheduledAt) sr.scheduledAt = new Date(scheduledAt);
    const dur = estimatedDurationMinutes || sr.estimatedDurationMinutes || 90;
    sr.estimatedDurationMinutes = dur;
    sr.scheduledEndAt = new Date(sr.scheduledAt.getTime() + dur * 60000);
    transitionStatus(sr, "Approved", req.user, reason || "Approved");
  } else if (action === "reject" && ["Submitted", "Under Review"].includes(sr.status)) {
    if (!reason) throw new AppError("Rejection reason is required", 400);
    transitionStatus(sr, "Rejected", req.user, reason);
  } else if (action === "reopen" && sr.status === "Rejected") {
    transitionStatus(sr, "Under Review", req.user, reason || "Reopened");
  } else {
    throw new AppError(`Invalid status transition from ${sr.status}`, 400);
  }

  await sr.save();
  res.json({ success: true, booking: sr });
});

// --- Manager: Assign / Reassign Technician with Overlap Check (FR-28 to FR-30, BR-14) ---
export const assignTechnician = asyncHandler(async (req, res) => {
  const { technicianId, reason } = z
    .object({
      technicianId: z.string(),
      reason: z.string().trim().optional(),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findById(req.params.id);
  if (!sr) throw new AppError("Service request not found", 404);
  const scope = getManagerCategoryFilter(req.user);
  if (scope && sr.category !== scope) throw new AppError("Forbidden", 403);

  if (!["Approved", "Assigned"].includes(sr.status)) {
    throw new AppError("Request must be Approved or Assigned to assign/reassign", 400);
  }
  if (sr.status === "Assigned" && !reason) {
    throw new AppError("Reassignment reason is required", 400);
  }

  const tech = await User.findOne({ _id: technicianId, role: "technician", isActive: true });
  if (!tech) throw new AppError("Active technician not found", 404);
  if (tech.techAvailability !== "Available") {
    throw new AppError(`Technician is currently ${tech.techAvailability}`, 400);
  }
  if (!tech.techQualifications.includes(sr.category)) {
    throw new AppError(`Technician is not qualified for ${sr.category}`, 400);
  }

  const start = sr.scheduledAt;
  const end = sr.scheduledEndAt || new Date(start.getTime() + sr.estimatedDurationMinutes * 60000);
  const overlap = await ServiceRequest.findOne({
    _id: { $ne: sr._id },
    assignedTechnicianId: tech._id,
    status: { $in: ["Assigned", "Inspecting", "In Progress", "Pending"] },
    scheduledAt: { $lt: end },
    scheduledEndAt: { $gt: start },
  });
  if (overlap) {
    throw new AppError(
      `Technician has an overlapping job (${overlap.requestId}) in this time window`,
      409
    );
  }

  sr.assignedTechnicianId = tech._id;
  transitionStatus(sr, "Assigned", req.user, reason || `Assigned to ${tech.name}`);
  await sr.save();

  await notifyUser({
    userId: tech._id,
    type: "TECHNICIAN_ASSIGNED",
    title: `Assigned to Job ${sr.requestId}`,
    message: `You have been assigned to ${sr.category} ${sr.serviceType} job ${sr.requestId}.`,
    relatedRequestId: sr._id,
  });

  res.json({ success: true, booking: sr });
});

// --- Technician: Start Inspecting, Diagnosis, Pause, Parts, Complete ---
export const startInspection = asyncHandler(async (req, res) => {
  const sr = await ServiceRequest.findOne({
    _id: req.params.id,
    assignedTechnicianId: req.user._id,
  });
  if (!sr) throw new AppError("Assigned job not found", 404);
  if (sr.status !== "Assigned") throw new AppError("Job must be Assigned to start inspection", 400);

  transitionStatus(sr, "Inspecting", req.user, "Technician arrived on site");
  await sr.save();
  res.json({ success: true, booking: sr });
});

export const submitDiagnosis = asyncHandler(async (req, res) => {
  const data = z
    .object({
      problemFound: z.string().trim().min(5),
      rootCause: z.string().trim().min(5),
      recommendedParts: z
        .array(z.object({ partId: z.string(), quantity: z.number().int().min(1) }))
        .default([]),
      estimatedLabour: z.number().min(0),
      hourMeterReading: z.number().min(0).optional(),
      photos: z.array(z.string().trim()).optional(),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findOne({
    _id: req.params.id,
    assignedTechnicianId: req.user._id,
    status: "Inspecting",
  });
  if (!sr) throw new AppError("Job must be in Inspecting state", 400);

  const diagnosis = await DiagnosisReport.findOneAndUpdate(
    { requestId: sr._id },
    { ...data, requestId: sr._id, technicianId: req.user._id },
    { upsert: true, new: true }
  );

  if (data.hourMeterReading !== undefined) {
    const eq = await Equipment.findById(sr.equipmentId);
    if (eq && data.hourMeterReading >= (eq.currentHourMeter || 0)) {
      eq.currentHourMeter = data.hourMeterReading;
      await eq.save();
      await checkHourMeterMaintenanceReminders(eq, data.hourMeterReading);
    }
  }

  res.status(201).json({ success: true, diagnosis });
});

export const sendQuotation = asyncHandler(async (req, res) => {
  const data = z
    .object({
      items: z
        .array(z.object({ partId: z.string(), quantity: z.number().int().min(1) }))
        .default([]),
      labourCharge: z.number().min(0),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findById(req.params.id);
  if (!sr) throw new AppError("Service request not found", 404);
  const scope = getManagerCategoryFilter(req.user);
  if (scope && sr.category !== scope) throw new AppError("Forbidden", 403);
  if (!["Inspecting", "Quote Sent"].includes(sr.status)) {
    throw new AppError("Quotation can only be sent from Inspecting state", 400);
  }

  const diagnosis = await DiagnosisReport.findOne({ requestId: sr._id });
  if (!diagnosis) throw new AppError("Diagnosis report is required before quoting (BR-17)", 400);

  const quotedItems = [];
  let partsTotal = 0;
  for (const item of data.items) {
    const part = await PartCatalog.findById(item.partId);
    if (!part || !part.isActive) {
      throw new AppError("All quoted parts must come from the active parts catalog (BR-18)", 400);
    }
    quotedItems.push({
      partId: part._id,
      name: part.name,
      quantity: item.quantity,
      unitPrice: part.unitPrice,
    });
    partsTotal += part.unitPrice * item.quantity;
  }

  await Quotation.updateMany(
    { requestId: sr._id, status: "sent" },
    { $set: { status: "superseded" } }
  );

  const quotation = await Quotation.create({
    requestId: sr._id,
    diagnosisId: diagnosis._id,
    preparedBy: req.user._id,
    items: quotedItems,
    labourCharge: data.labourCharge,
    totalAmount: partsTotal + data.labourCharge,
  });

  transitionStatus(sr, "Quote Sent", req.user, "Quotation sent to customer");
  await sr.save();
  res.status(201).json({ success: true, quotation, booking: sr });
});

export const decideQuotation = asyncHandler(async (req, res) => {
  const { decision } = z.object({ decision: z.enum(["accept", "decline"]) }).parse(req.body);
  const sr = await ServiceRequest.findOne({ _id: req.params.id, customerId: req.user._id });
  if (!sr) throw new AppError("Booking not found", 404);
  if (sr.status !== "Quote Sent") throw new AppError("No active quotation awaiting decision", 400);

  const quote = await Quotation.findOne({ requestId: sr._id, status: "sent" }).sort({ createdAt: -1 });
  if (!quote) throw new AppError("Quotation not found", 404);

  quote.status = decision === "accept" ? "accepted" : "declined";
  quote.decidedAt = new Date();
  await quote.save();

  if (decision === "accept") {
    // Reserve stock for quoted items that are in stock
    await withOptionalTransaction(async (session) => {
      for (const item of quote.items) {
        if (item.partId) {
          const part = await PartCatalog.findById(item.partId, null, session ? { session } : {});
          if (part && part.availableStock >= item.quantity) {
            await reserveStock({
              partId: item.partId,
              quantity: item.quantity,
              referenceType: "Quotation",
              referenceId: quote._id,
              reason: `Reserved for ${sr.requestId}`,
              performedBy: req.user._id,
              session,
            });
          }
        }
      }
    });
    transitionStatus(sr, "In Progress", req.user, "Customer accepted quotation");
    await notifyRoles({
      roles: sr.category === "AC" ? ["ac_manager", "super_admin"] : ["generator_manager", "super_admin"],
      type: "QUOTATION_APPROVED",
      title: `Quotation Approved (${sr.requestId})`,
      message: `Customer approved quotation for ${sr.requestId}.`,
      relatedRequestId: sr._id,
    });
  } else {
    transitionStatus(sr, "Quote Declined", req.user, "Customer declined quotation (visit fee only)");
  }
  await sr.save();
  res.json({ success: true, quotation: quote, booking: sr });
});

export const recordPartInstallation = asyncHandler(async (req, res) => {
  const data = z
    .object({
      partId: z.string(),
      quantity: z.number().int().min(1).default(1),
      serialOrBatchNumber: z.string().trim().min(1),
      oldPartReturnedToCustomer: z.boolean().default(false),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findOne({
    _id: req.params.id,
    assignedTechnicianId: req.user._id,
    status: "In Progress",
  });
  if (!sr) throw new AppError("Parts can only be installed when job is In Progress (BR-17)", 400);

  const part = await PartCatalog.findById(data.partId);
  if (!part) throw new AppError("Part not found in catalog (BR-18)", 404);

  const installation = await withOptionalTransaction(async (session) => {
    const opts = session ? { session } : {};
    await deductStock({
      partId: part._id,
      quantity: data.quantity,
      useReserved: (part.reservedQuantity || 0) >= data.quantity,
      referenceType: "ServiceRequest",
      referenceId: sr.requestId,
      reason: `Installed on job ${sr.requestId}`,
      performedBy: req.user._id,
      session,
    });

    const [created] = await PartInstallation.create(
      [
        {
          requestId: sr._id,
          partId: part._id,
          technicianId: req.user._id,
          serialOrBatchNumber: data.serialOrBatchNumber,
          oldPartReturnedToCustomer: data.oldPartReturnedToCustomer,
          batchMismatchFlag: Boolean(part.batchNumber) && data.serialOrBatchNumber !== part.batchNumber,
        },
      ],
      opts
    );
    return created;
  });

  res.status(201).json({ success: true, installation });
});

export const submitCompletionReport = asyncHandler(async (req, res) => {
  // Zod schema: now includes servicingCharge for technician earnings calculation
  const data = z
    .object({
      workPerformed: z.string().trim().min(10),
      hourMeterReading: z.number().min(0).optional(),
      serviceNotes: z.string().trim().max(2000).optional(),
      photos: z.array(z.string().trim()).optional(),
      // GENAC Fix: Servicing Charge field (required for correct earnings formula)
      // The 45% commission applies ONLY to the Servicing Charge
      servicingCharge: z.number().min(0).default(0),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findOne({
    _id: req.params.id,
    assignedTechnicianId: req.user._id,
    status: "In Progress",
  });
  if (!sr) throw new AppError("Job must be In Progress to submit completion report", 400);

  // Calculate technician earnings per GENAC Fix business rules:
  // Total = (Fixed Labour Payment: labourUnits × BDT 800) + (Servicing Commission: 45% of servicingCharge)
  const labourUnits = sr.assignedTechnicianId ? 1 : 0; // Will use sr's labour tracking logic; default 1 unit per job for single-technician jobs
  // Actually we need the labour units from the completion report form or job data
  // Let's compute based on standard 1 labour unit per job + 45% of servicing charge
  const fixedLabourPayment = 800; // BDT 800 per labour unit
  const servicingCommission = Math.round((data.servicingCharge || 0) * 0.45); // 45% of servicing charge
  const totalEarnings = fixedLabourPayment + servicingCommission;

  // Also check if sr has a labourUnits field we can use
  const labourFromSR = sr.labourUnits || 1; // Default to 1 if not set

  // Recalculate with actual labour units from service request
  const correctedFixedLabour = (labourFromSR || 1) * 800;
  const correctedServicingCommission = Math.round((data.servicingCharge || 0) * 0.45);
  const correctedTotalEarnings = correctedFixedLabour + correctedServicingCommission;

  const report = await CompletionReport.findOneAndUpdate(
    { requestId: sr._id },
    {
      requestId: sr._id,
      technicianId: req.user._id,
      workPerformed: data.workPerformed,
      hourMeterReading: data.hourMeterReading ?? null,
      serviceNotes: data.serviceNotes || "",
      photos: data.photos || [],
      // GENAC Fix earnings fields
      assignedLabourUnits: labourFromSR || 1,
      servicingChargeAtSubmission: data.servicingCharge || 0,
      fixedLabourPayment: correctedFixedLabour,
      servicingCommission: correctedServicingCommission,
      totalEarnings: correctedTotalEarnings,
      commissionRecorded: false, // Requires admin approval
      duplicateCheck: sr.requestId, // For duplicate prevention
    },
    { upsert: true, new: true }
  );

  if (data.hourMeterReading !== undefined) {
    const eq = await Equipment.findById(sr.equipmentId);
    if (eq && data.hourMeterReading >= (eq.currentHourMeter || 0)) {
      eq.currentHourMeter = data.hourMeterReading;
      await eq.save();
      await checkHourMeterMaintenanceReminders(eq, data.hourMeterReading);
    }
  }

  transitionStatus(sr, "Completed", req.user, "Completion report submitted");
  await sr.save();

  await notifyRoles({
    roles: sr.category === "AC" ? ["ac_manager", "super_admin"] : ["generator_manager", "super_admin"],
    type: "SERVICE_REPORT_SUBMITTED",
    title: `Job ${sr.requestId} Completed`,
    message: `Technician submitted completion report for ${sr.requestId}. Earnings: ৳${correctedTotalEarnings} (Fixed BDT ${correctedFixedLabour} + 45% commission ৳${correctedServicingCommission}). Ready for admin review.`,
    relatedRequestId: sr._id,
  });

  res.json({ success: true, report, booking: sr, earnings: { fixedLabourPayment: correctedFixedLabour, servicingCommission: correctedServicingCommission, totalEarnings: correctedTotalEarnings } });
});

export const verifyAndClose = asyncHandler(async (req, res) => {
  const { action, reason } = z
    .object({ action: z.enum(["close", "rework"]), reason: z.string().trim().optional() })
    .parse(req.body);

  const sr = await ServiceRequest.findById(req.params.id);
  if (!sr) throw new AppError("Service request not found", 404);
  const scope = getManagerCategoryFilter(req.user);
  if (scope && sr.category !== scope) throw new AppError("Forbidden", 403);
  if (sr.status !== "Completed") throw new AppError("Job must be Completed first", 400);

  if (action === "close") {
    transitionStatus(sr, "Closed", req.user, reason || "Verified and closed by manager");
  } else {
    if (!reason) throw new AppError("Rework reason is required", 400);
    transitionStatus(sr, "In Progress", req.user, reason);
  }
  await sr.save();
  res.json({ success: true, booking: sr });
});

export const cancelRequest = asyncHandler(async (req, res) => {
  const { reason } = z.object({ reason: z.string().trim().optional() }).parse(req.body);
  const sr = await ServiceRequest.findById(req.params.id);
  if (!sr) throw new AppError("Service request not found", 404);

  if (req.user.role === "customer") {
    if (!sr.customerId.equals(req.user._id)) throw new AppError("Forbidden", 403);
    if (!["Submitted", "Under Review", "Approved"].includes(sr.status)) {
      throw new AppError("Customers can cancel only before a technician is assigned (FR-20)", 400);
    }
  } else {
    const scope = getManagerCategoryFilter(req.user);
    if (scope && sr.category !== scope) throw new AppError("Forbidden", 403);
    if (!reason) throw new AppError("Cancellation reason is required", 400);
  }

  transitionStatus(sr, "Cancelled", req.user, reason || "Cancelled");
  await sr.save();
  res.json({ success: true, booking: sr });
});

// Manager: technicians qualified for the manager's category, currently active
export const listAssignableTechnicians = asyncHandler(async (req, res) => {
  const scope = getManagerCategoryFilter(req.user);
  const filter = { role: "technician", isActive: true };
  if (scope) filter.techQualifications = scope;

  const technicians = await User.find(filter)
    .select("name phone techQualifications techAvailability")
    .sort({ name: 1 });
  res.json({ success: true, technicians });
});

// Manager / Super Admin: create service job directly for a customer
export const createStaffBooking = asyncHandler(async (req, res) => {
  const data = z
    .object({
      customerId: z.string(),
      equipmentId: z.string(),
      serviceType: z.enum([
        "installation",
        "maintenance",
        "monthly_maintenance",
        "yearly_maintenance",
        "repair",
        "inspection",
        "load_test",
      ]),
      bookingType: z.enum(["scheduled", "emergency"]).default("scheduled"),
      priority: z.enum(["Low", "Normal", "High", "Emergency"]).default("Normal"),
      problemDescription: z.string().trim().min(5),
      address: z.string().trim().min(3),
      scheduledAt: z.string().datetime().optional(),
      estimatedDurationMinutes: z.number().int().min(15).max(480).default(90),
    })
    .parse(req.body);

  const eq = await Equipment.findOne({ _id: data.equipmentId, ownerId: data.customerId, isArchived: false });
  if (!eq) throw new AppError("Equipment not found for this customer", 404);

  const scope = getManagerCategoryFilter(req.user);
  if (scope && eq.category !== scope) throw new AppError("Forbidden: outside your category", 403);

  const settings = await getSystemSettings();
  const seq = await nextSequence("serviceRequest");
  const requestId = `GF-${String(seq).padStart(6, "0")}`;
  const scheduledAt = data.scheduledAt ? new Date(data.scheduledAt) : new Date();
  const scheduledEndAt = new Date(scheduledAt.getTime() + data.estimatedDurationMinutes * 60000);

  const booking = await ServiceRequest.create({
    requestId,
    customerId: data.customerId,
    equipmentId: eq._id,
    category: eq.category,
    serviceType: data.serviceType,
    priority: data.priority,
    bookingType: data.bookingType,
    status: "Approved",
    address: data.address,
    problemDescription: data.problemDescription,
    scheduledAt,
    scheduledEndAt,
    estimatedDurationMinutes: data.estimatedDurationMinutes,
    visitFeeAmount: data.bookingType === "emergency" ? settings.emergencyVisitFee : settings.scheduledVisitFee,
    visitFeePayment: { status: "verified", verifiedBy: req.user._id, verifiedAt: new Date() },
    statusHistory: [
      { status: "Approved", changedBy: req.user._id, changedAt: new Date(), note: "Created by staff" },
    ],
  });

  res.status(201).json({ success: true, booking });
});

// Manager / Technician: update operational job status (e.g. Waiting for Parts, In Progress, Reviewed)
export const updateJobStatus = asyncHandler(async (req, res) => {
  const { status, note } = z
    .object({
      status: z.enum(["Pending", "In Progress", "Waiting for Parts", "Reviewed"]),
      note: z.string().trim().max(500).optional(),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findById(req.params.id);
  if (!sr) throw new AppError("Service request not found", 404);

  if (req.user.role === "technician") {
    if (!sr.assignedTechnicianId || !sr.assignedTechnicianId.equals(req.user._id)) {
      throw new AppError("Forbidden", 403);
    }
    if (status === "Reviewed") {
      throw new AppError("Only Manager or Super Admin can mark job as Reviewed", 403);
    }
  } else {
    const scope = getManagerCategoryFilter(req.user);
    if (scope && sr.category !== scope) throw new AppError("Forbidden", 403);
  }

  transitionStatus(sr, status, req.user, note || `Status updated to ${status}`);
  await sr.save();
  res.json({ success: true, booking: sr });
});
