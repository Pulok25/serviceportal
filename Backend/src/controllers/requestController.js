import { z } from "zod";
import mongoose from "mongoose";
import ServiceRequest from "../models/ServiceRequest.js";
import Equipment from "../models/Equipment.js";
import User from "../models/User.js";
import DiagnosisReport from "../models/DiagnosisReport.js";
import Quotation from "../models/Quotation.js";
import PartCatalog from "../models/PartCatalog.js";
import PartInstallation from "../models/PartInstallation.js";
import CompletionReport from "../models/CompletionReport.js";
import AuditLog from "../models/AuditLog.js";
import JobAttachment from "../models/JobAttachment.js";
import Invoice from "../models/Invoice.js";
import { checkHourMeterMaintenanceReminders } from "./equipmentController.js";
import { deductStock, reserveStock, withOptionalTransaction } from "../services/inventoryService.js";
import { notifyRoles, notifyUser } from "../services/notificationService.js";
import { nextSequence } from "../models/Counter.js";
import { getManagerCategoryFilter } from "../middleware/auth.js";
import { calculateTechnicianEarnings } from "../services/earningsService.js";
import { calculateInvoicePaymentState } from "../services/invoiceService.js";
import { classifyLegacyCompletionReport } from "../services/migrationService.js";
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
    attachmentCount: 0,
    attachmentTotalBytes: 0,
    attachmentQuotaInitialized: true,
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
    .populate("customerId", "name phone email")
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

  // Attach the job's reports & attachments so the customer and staff can read them
  const [diagnosis, quotation, completionReport, invoices, rawAttachments] = await Promise.all([
    DiagnosisReport.findOne({ requestId: sr._id }).lean(),
    Quotation.findOne({ requestId: sr._id }).sort({ createdAt: -1 }).lean(),
    CompletionReport.findOne({ requestId: sr._id }).lean(),
    Invoice.find({ requestId: sr._id }).sort({ createdAt: -1 }).lean(),
    JobAttachment.find({ requestId: sr._id }).sort({ uploadedAt: 1 }).lean(),
  ]);
  obj.diagnosis = diagnosis;
  obj.quotation = quotation;
  obj.completionReport = completionReport;
  obj.invoices = invoices;
  obj.attachments = rawAttachments.map((att) => ({
    id: att._id,
    requestId: att.requestId,
    uploaderId: att.uploaderId,
    stage: att.stage,
    category: att.category,
    originalFilename: att.originalFilename,
    mimeType: att.mimeType,
    extension: att.extension,
    sizeBytes: att.sizeBytes,
    description: att.description || "",
    uploadedAt: att.uploadedAt || att.createdAt,
    contentUrl: `/api/bookings/${sr._id}/attachments/${att._id}/content`,
  }));

  // BR-21: Technician sees customer phone ONLY while job is active (Assigned..Completed)
  if (req.user.role === "technician") {
    const activeStatuses = [
      "Assigned",
      "Inspecting",
      "Inspection Report Submitted",
      "Quote Sent",
      "In Progress",
      "Waiting for Parts",
      "Pending",
      "Completed",
    ];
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
      throw new AppError("Visit fee must be confirmed before accepting the request (BR-15)", 400);
    }
    if (scheduledAt) sr.scheduledAt = new Date(scheduledAt);
    const dur = estimatedDurationMinutes || sr.estimatedDurationMinutes || 90;
    sr.estimatedDurationMinutes = dur;
    sr.scheduledEndAt = new Date(sr.scheduledAt.getTime() + dur * 60000);
    transitionStatus(sr, "Approved", req.user, reason || "Accepted");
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
    status: { $in: ["Inspecting", "Inspection Report Submitted"] },
  });
  if (!sr) throw new AppError("Job must be in Inspecting state", 400);

  const existingReport = await DiagnosisReport.findOne({ requestId: sr._id });
  if (existingReport) {
    throw new AppError("Before-inspection report has already been submitted", 409);
  }

  const hasBeforeInspectionAttachment = await JobAttachment.exists({
    requestId: sr._id,
    stage: "before_inspection",
  });
  if (!hasBeforeInspectionAttachment) {
    throw new AppError("At least one before-inspection attachment is required", 400);
  }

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

  sr.inspectionReportSubmittedAt = new Date();
  sr.inspectionReportSubmittedBy = req.user._id;
  transitionStatus(sr, "Inspection Report Submitted", req.user, "Before-inspection report submitted");
  await sr.save();

  await notifyRoles({
    roles: sr.category === "AC" ? ["ac_manager", "super_admin"] : ["generator_manager", "super_admin"],
    type: "INSPECTION_REPORT_SUBMITTED",
    title: `Inspection Report Ready (${sr.requestId})`,
    message: `Technician submitted the before-inspection report and attachments for ${sr.requestId}.`,
    relatedRequestId: sr._id,
  });

  res.status(201).json({ success: true, diagnosis });
});

export const sendQuotation = asyncHandler(async (req, res) => {
  const data = z
    .object({
      items: z
        .array(z.object({ partId: z.string(), quantity: z.number().int().min(1) }))
        .default([]),
      labourCharge: z.number().min(0),
      headTechnicianCharge: z.number().min(0).default(0),
      transportationCost: z.number().min(0).default(0),
      otherCharges: z.number().min(0).default(0),
      notes: z.string().trim().max(1500).optional(),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findById(req.params.id);
  if (!sr) throw new AppError("Service request not found", 404);
  const scope = getManagerCategoryFilter(req.user);
  if (scope && sr.category !== scope) throw new AppError("Forbidden", 403);
  if (!["Inspecting", "Inspection Report Submitted", "Quote Sent"].includes(sr.status)) {
    throw new AppError("Quotation can only be sent after an inspection report", 400);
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
    headTechnicianCharge: data.headTechnicianCharge,
    labourCharge: data.labourCharge,
    transportationCost: data.transportationCost,
    otherCharges: data.otherCharges,
    notes: data.notes || "",
    totalAmount:
      partsTotal +
      data.headTechnicianCharge +
      data.labourCharge +
      data.transportationCost +
      data.otherCharges,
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
      title: `Quotation Accepted (${sr.requestId})`,
      message: `Customer accepted quotation for ${sr.requestId}.`,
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
  const data = z
    .object({
      workPerformed: z.string().trim().min(10),
      finalCondition: z.string().trim().max(2000).optional(),
      hourMeterReading: z.number().min(0).optional(),
      serviceNotes: z.string().trim().max(2000).optional(),
      photos: z.array(z.string().trim()).optional(),
      labourUnits: z.number().int().min(0).optional(),
      servicingCharge: z.number().min(0),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findOne({
    _id: req.params.id,
    assignedTechnicianId: req.user._id,
  });
  if (!sr) throw new AppError("Assigned job not found", 404);

  const existingReport = await CompletionReport.findOne({ requestId: sr._id });
  // A report may only be resubmitted when the Manager sent the job back for rework.
  const isRework = Boolean(existingReport) && sr.status === "In Progress";
  if (existingReport && !isRework) {
    throw new AppError(
      "After-service report has already been submitted",
      409
    );
  }

  const hasAfterRepairAttachment = await JobAttachment.exists({
    requestId: sr._id,
    stage: "after_repair",
  });
  if (!hasAfterRepairAttachment) {
    throw new AppError("At least one after-service attachment is required", 400);
  }

  if (sr.status !== "In Progress") {
    throw new AppError("Job must be In Progress to submit completion report", 400);
  }

  // Explicit labourUnits resolution: never silently fall back to 1
  const resolvedLabourUnits =
    data.labourUnits !== undefined ? data.labourUnits : sr.labourUnits;

  const earnings = calculateTechnicianEarnings(resolvedLabourUnits, data.servicingCharge);

  // Earnings already approved or paid are a financial record: rework must not change them.
  const earningsLocked =
    isRework &&
    Boolean(
      existingReport.paymentRecorded ||
        existingReport.adminApproved ||
        existingReport.commissionRecorded ||
        existingReport.manualReviewRequired
    );

  const workFields = {
    workPerformed: data.workPerformed,
    hourMeterReading: data.hourMeterReading ?? null,
    serviceNotes: data.serviceNotes || "",
    finalCondition: data.finalCondition || sr.finalCondition || "",
    photos: data.photos || [],
    completedAt: new Date(),
  };

  const report = await CompletionReport.findOneAndUpdate(
    { requestId: sr._id },
    earningsLocked ? workFields : {
      requestId: sr._id,
      technicianId: req.user._id,
      ...workFields,
      // Immutable earnings snapshot at completion submission
      assignedLabourUnits: earnings.labourUnits,
      servicingChargeAtSubmission: earnings.servicingCharge,
      fixedLabourPayment: earnings.fixedLabourPayment,
      servicingCommission: earnings.servicingCommission,
      totalEarnings: earnings.totalEarnings,
      approvalStatus: "pending",
      adminApproved: false,
      approvedBy: null,
      approvedAt: null,
      approvedReason: "",
      commissionRecorded: false, // Requires admin approval before payable
      duplicateCheck: sr.requestId,
    },
    { upsert: true, new: true }
  );

  if (data.finalCondition) {
    sr.finalCondition = data.finalCondition;
  }

  if (data.hourMeterReading !== undefined) {
    const eq = await Equipment.findById(sr.equipmentId);
    if (eq && data.hourMeterReading >= (eq.currentHourMeter || 0)) {
      eq.currentHourMeter = data.hourMeterReading;
      await eq.save();
      await checkHourMeterMaintenanceReminders(eq, data.hourMeterReading);
    }
  }

  sr.completionReportSubmittedAt = new Date();
  sr.completionReportSubmittedBy = req.user._id;
  transitionStatus(sr, "Completed", req.user, "Completion report submitted");
  await sr.save();

  await notifyRoles({
    roles: sr.category === "AC" ? ["ac_manager", "super_admin"] : ["generator_manager", "super_admin"],
    type: "SERVICE_REPORT_SUBMITTED",
    title: `Job ${sr.requestId} Completed`,
    message: `Technician submitted completion report for ${sr.requestId}. Earnings: ৳${earnings.totalEarnings} (Fixed BDT ${earnings.fixedLabourPayment} + 45% commission ৳${earnings.servicingCommission}). Ready for admin review.`,
    relatedRequestId: sr._id,
  });

  res.json({
    success: true,
    report,
    booking: sr,
    earnings: earningsLocked
      ? {
          labourUnits: existingReport.assignedLabourUnits,
          fixedLabourPayment: existingReport.fixedLabourPayment,
          servicingCommission: existingReport.servicingCommission,
          totalEarnings: existingReport.totalEarnings,
        }
      : {
          labourUnits: earnings.labourUnits,
          fixedLabourPayment: earnings.fixedLabourPayment,
          servicingCommission: earnings.servicingCommission,
          totalEarnings: earnings.totalEarnings,
        },
  });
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
    transitionStatus(sr, "Closed", req.user, reason || "Checked and closed by manager");

    const existingInvoice = await Invoice.findOne({ requestId: sr._id });
    const settings = await getSystemSettings();
    if (existingInvoice) {
      if (existingInvoice.status === "Draft") {
        const labourMonths = {
          maintenance: settings.labourWarrantyMonths?.routine ?? 1,
          monthly_maintenance: settings.labourWarrantyMonths?.routine ?? 1,
          yearly_maintenance: settings.labourWarrantyMonths?.routine ?? 1,
          repair: settings.labourWarrantyMonths?.repair ?? 3,
          installation: settings.labourWarrantyMonths?.installation ?? 6,
        }[sr.serviceType] || 0;
        const now = new Date();
        if (labourMonths > 0) {
          existingInvoice.labourWarrantyEndAt = new Date(
            now.getFullYear(),
            now.getMonth() + labourMonths,
            now.getDate()
          );
        }
        const hasInstalledParts = await PartInstallation.exists({ requestId: sr._id });
        if (hasInstalledParts) {
          existingInvoice.partsWarrantyEndAt = new Date(
            now.getFullYear(),
            now.getMonth() + (settings.partsWarrantyMonths ?? 6),
            now.getDate()
          );
        }
        existingInvoice.status = "Issued";
        await existingInvoice.save();
        await notifyUser({
          userId: sr.customerId,
          type: "JOB_CLOSED_INVOICE_READY",
          title: `Job ${sr.requestId} Completed`,
          message: `Your completed service report, invoice, and warranty information are now available.`,
          relatedRequestId: sr._id,
        });
      }
    } else {
      const quote = await Quotation.findOne({ requestId: sr._id, status: "accepted" });
      if (!quote) throw new AppError("Accepted quotation is required before closing the job", 400);

      const items = quote.items.map((item) => ({
        description: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        total: item.quantity * item.unitPrice,
      }));
      const partsCost = items.reduce((sum, item) => sum + item.total, 0);
      const subtotal =
        partsCost +
        (quote.headTechnicianCharge || 0) +
        (quote.labourCharge || 0) +
        (quote.transportationCost || 0) +
        (quote.otherCharges || 0);
      const vatRate = settings.vatRate ?? 0;
      const vatAmount = Math.round((subtotal * vatRate) / 100);
      const totalAmount = subtotal + vatAmount;
      const paymentState = calculateInvoicePaymentState(totalAmount, sr.visitFeeAmount);
      const seq = await nextSequence("invoice");
      const invoiceNumber = `INV-${String(seq).padStart(6, "0")}`;
      const labourMonths = {
        maintenance: settings.labourWarrantyMonths?.routine ?? 1,
        monthly_maintenance: settings.labourWarrantyMonths?.routine ?? 1,
        yearly_maintenance: settings.labourWarrantyMonths?.routine ?? 1,
        repair: settings.labourWarrantyMonths?.repair ?? 3,
        installation: settings.labourWarrantyMonths?.installation ?? 6,
      }[sr.serviceType] || 0;
      const now = new Date();
      const labourWarrantyEndAt =
        labourMonths > 0
          ? new Date(now.getFullYear(), now.getMonth() + labourMonths, now.getDate())
          : null;
      const hasInstalledParts = await PartInstallation.exists({ requestId: sr._id });
      const partsWarrantyEndAt = hasInstalledParts
        ? new Date(
            now.getFullYear(),
            now.getMonth() + (settings.partsWarrantyMonths ?? 6),
            now.getDate()
          )
        : null;

      await Invoice.create({
        invoiceNumber,
        invoiceType: partsCost > 0 ? "combined" : "service",
        requestId: sr._id,
        quotationId: quote._id,
        customerId: sr.customerId,
        status: "Issued",
        paymentStatus: paymentState.paymentStatus,
        items,
        headTechnicianCharge: quote.headTechnicianCharge || 0,
        labourCharge: quote.labourCharge || 0,
        partsCost,
        transportationCost: quote.transportationCost || 0,
        otherCharges: quote.otherCharges || 0,
        chargeRatesSnapshot: {
          headTechnicianCharge: settings.headTechnicianCharge ?? 1000,
          labourCharge: settings.labourCharge ?? 800,
        },
        visitFeeCredited: sr.visitFeeAmount,
        subtotal,
        vatRate,
        vatAmount,
        totalAmount,
        paidAmount: paymentState.paidAmount,
        balanceDue: paymentState.balanceDue,
        labourWarrantyEndAt,
        partsWarrantyEndAt,
      });

      await notifyUser({
        userId: sr.customerId,
        type: "JOB_CLOSED_INVOICE_READY",
        title: `Job ${sr.requestId} Completed`,
        message: `Your completed service report, invoice, and warranty information are now available.`,
        relatedRequestId: sr._id,
      });
    }

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "JOB_VERIFIED_AND_CLOSED",
      entityType: "ServiceRequest",
      entityId: sr.requestId,
      newValues: { status: "Closed", invoiceGenerated: !existingInvoice },
      isSuperAdminOverride: req.user.role === "super_admin",
      ip: req.ip || "",
    });
  } else {
    if (!reason) throw new AppError("Rework reason is required", 400);
    transitionStatus(sr, "In Progress", req.user, reason);
    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "JOB_SENT_FOR_REWORK",
      entityType: "ServiceRequest",
      entityId: sr.requestId,
      newValues: { status: "In Progress", reason },
      isSuperAdminOverride: req.user.role === "super_admin",
      ip: req.ip || "",
    });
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

async function assertCompletionReportNotAmbiguous(requestId) {
  const existing = await CompletionReport.findOne({ requestId });
  if (!existing) return;

  if (existing.manualReviewRequired) {
    throw new AppError(
      "Completion report is flagged for manual review and cannot be processed automatically",
      409
    );
  }

  // Unmigrated legacy document without approvalStatus: verify consistency before financial action
  if (existing.approvalStatus === undefined) {
    let auditEvents = [];
    const canQueryAudit =
      mongoose.connection.readyState === 1 || AuditLog.find !== mongoose.Model.find;
    if (canQueryAudit) {
      auditEvents = await AuditLog.find({
        entityType: "CompletionReport",
        entityId: String(existing._id),
        action: { $in: ["EARNINGS_APPROVED", "EARNINGS_REJECTED"] },
      })
        .sort({ createdAt: 1 })
        .lean();
    }

    const { targetStatus, reasons } = classifyLegacyCompletionReport(existing, auditEvents);
    if (!targetStatus) {
      const canUpdateReport =
        mongoose.connection.readyState === 1 ||
        CompletionReport.updateOne !== mongoose.Model.updateOne;
      if (canUpdateReport) {
        await CompletionReport.updateOne(
          { _id: existing._id, approvalStatus: { $exists: false } },
          { $set: { manualReviewRequired: true, manualReviewReasons: reasons } }
        ).catch(() => {});
      }
      throw new AppError(
        `Completion report requires manual review: ${reasons.join("; ")}`,
        409
      );
    }
  }
}

// --- Manager / Super Admin: Approve Technician Earnings (GENAC Fix) ---
export const approveTechnicianEarnings = asyncHandler(async (req, res) => {
  const { approved, reason } = z
    .object({
      approved: z.boolean(),
      reason: z.string().trim().max(500).optional(),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findById(req.params.id);
  if (!sr) throw new AppError("Service request not found", 404);

  const scope = getManagerCategoryFilter(req.user);
  if (scope && sr.category !== scope) throw new AppError("Forbidden", 403);
  if (sr.status !== "Completed") throw new AppError("Job must be Completed to approve earnings", 400);

  await assertCompletionReportNotAmbiguous(sr._id);

  const pendingFilter = {
    requestId: sr._id,
    paymentRecorded: false,
    manualReviewRequired: { $ne: true },
    $or: [
      { approvalStatus: "pending" },
      // Legacy compatibility: older docs without approvalStatus that have no prior decision
      {
        approvalStatus: { $exists: false },
        commissionRecorded: false,
        adminApproved: false,
        approvedAt: null,
        approvedReason: { $in: ["", null] },
      },
    ],
  };

  const report = approved
    ? await CompletionReport.findOneAndUpdate(
        pendingFilter,
        {
          $set: {
            approvalStatus: "approved",
            adminApproved: true,
            approvedBy: req.user._id,
            approvedAt: new Date(),
            approvedReason: reason || "Earnings approved by admin",
            commissionRecorded: true,
          },
        },
        { new: true }
      )
    : await CompletionReport.findOneAndUpdate(
        pendingFilter,
        {
          $set: {
            approvalStatus: "rejected",
            adminApproved: false,
            approvedBy: req.user._id,
            approvedAt: new Date(),
            approvedReason: reason || "Earnings rejected by admin",
            commissionRecorded: false,
          },
        },
        { new: true }
      );

  if (!report) {
    const existing = await CompletionReport.findOne({ requestId: sr._id });
    if (!existing) throw new AppError("Completion report not found", 404);
    if (existing.manualReviewRequired) {
      throw new AppError(
        "Completion report is flagged for manual review and cannot be approved or rejected automatically",
        409
      );
    }
    if (existing.paymentRecorded) {
      throw new AppError("Cannot modify approval after payment has been recorded", 409);
    }
    if (existing.approvalStatus === "approved" || existing.commissionRecorded || existing.adminApproved) {
      throw new AppError("Earnings already approved and commission recorded", 409);
    }
    if (
      existing.approvalStatus === "rejected" ||
      (!existing.approvalStatus && !existing.commissionRecorded && Boolean(existing.approvedReason))
    ) {
      throw new AppError("Earnings have already been rejected", 409);
    }
    throw new AppError("Unable to update earnings approval state", 409);
  }

  // Also update the ServiceRequest with total earnings
  sr.totalTechnicianEarnings = report.totalEarnings;
  sr.labourUnits = report.assignedLabourUnits;
  sr.servicingCharge = report.servicingChargeAtSubmission;
  await sr.save();

  const auditRecorded = await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: approved ? "EARNINGS_APPROVED" : "EARNINGS_REJECTED",
    entityType: "CompletionReport",
    entityId: report._id.toString(),
    newValues: {
      adminApproved: approved,
      totalEarnings: report.totalEarnings,
      fixedLabourPayment: report.fixedLabourPayment,
      servicingCommission: report.servicingCommission,
    },
    isSuperAdminOverride: req.user.role === "super_admin",
    ip: req.ip || "",
  });
  if (!auditRecorded) {
    console.error(
      JSON.stringify({
        level: "error",
        event: "EARNINGS_AUDIT_LOG_FAILED",
        requestId: sr._id.toString(),
        reportId: report._id.toString(),
        actorId: req.user._id.toString(),
        action: approved ? "EARNINGS_APPROVED" : "EARNINGS_REJECTED",
      })
    );
  }

  await notifyUser({
    userId: report.technicianId,
    type: approved ? "EARNINGS_APPROVED" : "EARNINGS_REJECTED",
    title: approved ? `Earnings Accepted for ${sr.requestId}` : `Earnings Rejected for ${sr.requestId}`,
    message: approved
      ? `Your earnings of ৳${report.totalEarnings} (Fixed ৳${report.fixedLabourPayment} + 45% commission ৳${report.servicingCommission}) have been accepted.`
      : `Your earnings for ${sr.requestId} were not accepted. Reason: ${report.approvedReason}`,
    relatedRequestId: sr._id,
  });

  res.json({
    success: true,
    auditRecorded,
    report,
    earnings: {
      fixedLabourPayment: report.fixedLabourPayment,
      servicingCommission: report.servicingCommission,
      totalEarnings: report.totalEarnings,
    },
  });
});

// --- Manager / Super Admin: Record Payment to Technician (GENAC Fix) ---
export const recordTechnicianPayment = asyncHandler(async (req, res) => {
  const { paymentMethod, trxId, senderNumber, notes } = z
    .object({
      paymentMethod: z.enum(["bKash", "Nagad", "Bank Transfer", "Cash"]),
      trxId: z.string().trim().min(4).max(60),
      senderNumber: z.string().trim().min(7).max(25).optional(),
      notes: z.string().trim().max(500).optional(),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findById(req.params.id);
  if (!sr) throw new AppError("Service request not found", 404);

  const scope = getManagerCategoryFilter(req.user);
  if (scope && sr.category !== scope) throw new AppError("Forbidden", 403);
  if (sr.status !== "Completed" && sr.status !== "Closed") throw new AppError("Job must be Completed or Closed to record payment", 400);

  await assertCompletionReportNotAmbiguous(sr._id);

  let report;
  try {
    report = await CompletionReport.findOneAndUpdate(
      {
        requestId: sr._id,
        paymentRecorded: false,
        manualReviewRequired: { $ne: true },
        $or: [
          { approvalStatus: "approved", adminApproved: true },
          // Legacy compatibility: older docs without approvalStatus that were approved
          { approvalStatus: { $exists: false }, adminApproved: true, commissionRecorded: true },
        ],
      },
      {
        $set: {
          paymentRecorded: true,
          paymentTrxId: trxId,
          paymentMethod,
          paymentSenderNumber: senderNumber || "",
          paymentNotes: notes || "",
          paymentRecordedBy: req.user._id,
          paymentRecordedAt: new Date(),
        },
      },
      { new: true }
    );
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError("This TrxID has already been used", 409);
    }
    throw err;
  }

  if (!report) {
    const existing = await CompletionReport.findOne({ requestId: sr._id });
    if (!existing) throw new AppError("Completion report not found", 404);
    if (existing.manualReviewRequired) {
      throw new AppError(
        "Completion report is flagged for manual review and cannot be paid automatically",
        409
      );
    }
    if (existing.paymentRecorded) {
      throw new AppError("Payment already recorded for this job", 409);
    }
    if (
      existing.approvalStatus === "rejected" ||
      (!existing.approvalStatus && !existing.commissionRecorded && Boolean(existing.approvedReason))
    ) {
      throw new AppError("Rejected earnings cannot be paid", 400);
    }
    if (!existing.adminApproved || (existing.approvalStatus && existing.approvalStatus !== "approved")) {
      throw new AppError("Earnings must be approved before payment can be recorded", 400);
    }
    throw new AppError("Unable to record technician payment", 409);
  }

  const auditRecorded = await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: "TECHNICIAN_PAYMENT_RECORDED",
    entityType: "CompletionReport",
    entityId: report._id.toString(),
    newValues: {
      paymentRecorded: true,
      paymentMethod,
      trxId,
      amount: report.totalEarnings,
    },
    isSuperAdminOverride: req.user.role === "super_admin",
    ip: req.ip || "",
  });
  if (!auditRecorded) {
    console.error(
      JSON.stringify({
        level: "error",
        event: "PAYMENT_AUDIT_LOG_FAILED",
        requestId: sr._id.toString(),
        reportId: report._id.toString(),
        actorId: req.user._id.toString(),
        action: "TECHNICIAN_PAYMENT_RECORDED",
      })
    );
  }

  await notifyUser({
    userId: report.technicianId,
    type: "PAYMENT_RECORDED",
    title: `Payment Recorded for ${sr.requestId}`,
    message: `Payment of ৳${report.totalEarnings} has been recorded via ${paymentMethod} (TrxID: ${trxId}).`,
    relatedRequestId: sr._id,
  });

  res.json({ success: true, auditRecorded, report });
});

// Manager: technicians qualified for the manager's category, currently active
export const listAssignableTechnicians = asyncHandler(async (req, res) => {
  const scope = getManagerCategoryFilter(req.user);
  const filter = { role: "technician", isActive: true };
  if (scope) filter.techQualifications = scope;

  const rows = await User.find(filter)
    .select("name phone techQualifications techAvailability profilePhotoKey")
    .sort({ name: 1 })
    .lean();

  const technicianIds = rows.map((row) => row._id);
  const jobCounts = await ServiceRequest.aggregate([
    { $match: { assignedTechnicianId: { $in: technicianIds }, isArchived: false } },
    {
      $group: {
        _id: "$assignedTechnicianId",
        assigned: { $sum: { $cond: [{ $eq: ["$status", "Assigned"] }, 1, 0] } },
        active: {
          $sum: {
            $cond: [
              { $in: ["$status", ["Inspecting", "Inspection Report Submitted", "Quote Sent", "In Progress", "Waiting for Parts", "Pending"]] },
              1,
              0,
            ],
          },
        },
        completed: {
          $sum: { $cond: [{ $in: ["$status", ["Completed", "Reviewed", "Closed"]] }, 1, 0] },
        },
        total: { $sum: 1 },
      },
    },
  ]);
  const countByTechnician = new Map(jobCounts.map((row) => [String(row._id), row]));

  const technicians = rows.map(({ profilePhotoKey, ...rest }) => {
    const counts = countByTechnician.get(String(rest._id)) || {};
    return {
      ...rest,
      hasProfilePhoto: Boolean(profilePhotoKey),
      profilePhotoUrl: profilePhotoKey
        ? `/api/bookings/technicians/${rest._id}/photo`
        : null,
      jobCounts: {
        assigned: counts.assigned || 0,
        active: counts.active || 0,
        completed: counts.completed || 0,
        total: counts.total || 0,
      },
    };
  });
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
    attachmentCount: 0,
    attachmentTotalBytes: 0,
    attachmentQuotaInitialized: true,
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
    const allowedTechnicianStatuses = {
      "Waiting for Parts": ["In Progress"],
      "Pending": ["In Progress", "Waiting for Parts"],
      // Resume work after a pause or once parts arrive
      "In Progress": ["Pending", "Waiting for Parts"],
    };
    if (allowedTechnicianStatuses[status]?.includes(sr.status) !== true) {
      throw new AppError(`Invalid technician status transition from ${sr.status} to ${status}`, 400);
    }
  } else {
    const scope = getManagerCategoryFilter(req.user);
    if (scope && sr.category !== scope) throw new AppError("Forbidden", 403);
    if (status !== "Reviewed" || sr.status !== "Completed") {
      throw new AppError("Managers can only mark Completed jobs as Reviewed", 400);
    }
  }

  transitionStatus(sr, status, req.user, note || `Status updated to ${status}`);
  await sr.save();
  res.json({ success: true, booking: sr });
});
