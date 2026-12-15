import { z } from "zod";
import WarrantyClaim from "../models/WarrantyClaim.js";
import MaintenanceSchedule from "../models/MaintenanceSchedule.js";
import Feedback from "../models/Feedback.js";
import Notification from "../models/Notification.js";
import ServiceRequest from "../models/ServiceRequest.js";
import Invoice from "../models/Invoice.js";
import PartInstallation from "../models/PartInstallation.js";
import Equipment from "../models/Equipment.js";
import ProductInquiry from "../models/ProductInquiry.js";
import User, { TECH_AVAILABILITIES } from "../models/User.js";
import { getManagerCategoryFilter } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";

// --- Technician Availability (FR-71) ---
export const updateTechAvailability = asyncHandler(async (req, res) => {
  const { availability } = z
    .object({ availability: z.enum(TECH_AVAILABILITIES) })
    .parse(req.body);
  req.user.techAvailability = availability;
  await req.user.save();
  res.json({ success: true, techAvailability: req.user.techAvailability });
});

// --- Notifications (FR-46) ---
export const listNotifications = asyncHandler(async (req, res) => {
  const notifications = await Notification.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(50);
  res.json({ success: true, notifications });
});

export const listCustomerServiceRecords = asyncHandler(async (req, res) => {
  const requestIds = await ServiceRequest.find({ customerId: req.user._id }).distinct("_id");
  const [feedback, warrantyClaims, partInstallations] = await Promise.all([
    Feedback.find({ customerId: req.user._id })
      .populate("requestId", "requestId status category serviceType")
      .sort({ createdAt: -1 })
      .lean(),
    WarrantyClaim.find({ customerId: req.user._id })
      .populate("requestId", "requestId status category serviceType")
      .populate("invoiceId", "invoiceNumber status paymentStatus labourWarrantyEndAt partsWarrantyEndAt")
      .sort({ createdAt: -1 })
      .lean(),
    PartInstallation.find({ requestId: { $in: requestIds } })
      .populate("requestId", "requestId status")
      .populate("partId", "name sku oemPartNumber")
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  res.json({ success: true, feedback, warrantyClaims, partInstallations });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const n = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { $set: { isRead: true } },
    { new: true }
  );
  if (!n) throw new AppError("Notification not found", 404);
  res.json({ success: true, notification: n });
});

// --- Feedback & Complaints (FR-55) ---
export const submitFeedback = asyncHandler(async (req, res) => {
  const data = z
    .object({
      requestId: z.string(),
      rating: z.number().int().min(1).max(5),
      remark: z.string().trim().max(1000).optional(),
      isComplaint: z.boolean().default(false),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findOne({
    _id: data.requestId,
    customerId: req.user._id,
  });
  if (!sr) throw new AppError("Service request not found", 404);
  if (!["Completed", "Closed"].includes(sr.status)) {
    throw new AppError("Feedback can only be submitted for Completed or Closed jobs", 400);
  }

  const existing = await Feedback.findOne({ requestId: sr._id });
  if (existing) {
    throw new AppError("Feedback or complaint has already been submitted for this job", 409);
  }

  const fb = await Feedback.create({
    requestId: sr._id,
    customerId: req.user._id,
    technicianId: sr.assignedTechnicianId,
    rating: data.rating,
    remark: data.remark || "",
    isComplaint: data.isComplaint,
    complaintStatus: data.isComplaint ? "Open" : null,
  });
  res.status(201).json({ success: true, feedback: fb });
});

export const updateComplaintStatus = asyncHandler(async (req, res) => {
  const { complaintStatus, escalatedToSuperAdmin } = z
    .object({
      complaintStatus: z.enum(["Open", "In Review", "Resolved"]),
      escalatedToSuperAdmin: z.boolean().optional(),
    })
    .parse(req.body);

  const fb = await Feedback.findById(req.params.id).populate("requestId", "category");
  if (!fb) throw new AppError("Feedback not found", 404);

  const scope = getManagerCategoryFilter(req.user);
  if (scope && fb.requestId?.category !== scope) {
    throw new AppError("Forbidden: outside your equipment category", 403);
  }

  fb.complaintStatus = complaintStatus;
  if (escalatedToSuperAdmin !== undefined) {
    fb.escalatedToSuperAdmin = escalatedToSuperAdmin;
  }
  await fb.save();
  res.json({ success: true, feedback: fb });
});

// --- Warranty Claims (FR-68 to FR-70) ---
export const createWarrantyClaim = asyncHandler(async (req, res) => {
  const data = z
    .object({
      requestId: z.string(),
      claimType: z.enum(["labour", "parts"]),
      installedPartId: z.string().optional(),
      description: z.string().trim().min(10).max(1000),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findOne({
    _id: data.requestId,
    customerId: req.user._id,
    status: "Closed",
  });
  if (!sr) throw new AppError("Only your own Closed jobs qualify for a warranty claim", 400);

  const invoice = await Invoice.findOne({ requestId: sr._id, status: "Paid" });
  if (!invoice) throw new AppError("Paid invoice not found for this job", 400);

  const now = new Date();
  if (data.claimType === "labour" && (!invoice.labourWarrantyEndAt || invoice.labourWarrantyEndAt < now)) {
    throw new AppError("Labour warranty period has expired", 400);
  }
  if (data.claimType === "parts") {
    if (!data.installedPartId) {
      throw new AppError("Installed part reference is required for a parts claim", 400);
    }
    if (!invoice.partsWarrantyEndAt || invoice.partsWarrantyEndAt < now) {
      throw new AppError("Parts warranty period has expired", 400);
    }
  }

  const claim = await WarrantyClaim.create({
    requestId: sr._id,
    invoiceId: invoice._id,
    customerId: req.user._id,
    claimType: data.claimType,
    installedPartId: data.installedPartId || null,
    description: data.description,
  });
  res.status(201).json({ success: true, claim });
});

// --- Maintenance Schedules (FR-37 to FR-40) ---
export const listMaintenanceSchedules = asyncHandler(async (req, res) => {
  const filter = { isArchived: false };
  if (req.user.role === "customer") {
    const eqIds = await Equipment.find({ ownerId: req.user._id }).distinct("_id");
    filter.equipmentId = { $in: eqIds };
  } else {
    const scope = getManagerCategoryFilter(req.user);
    if (scope) filter.category = scope;
  }
  const schedules = await MaintenanceSchedule.find(filter)
    .populate("equipmentId", "brand model category location")
    .sort({ nextServiceAt: 1 });
  res.json({ success: true, schedules });
});

export const createMaintenanceSchedule = asyncHandler(async (req, res) => {
  const data = z
    .object({
      equipmentId: z.string(),
      intervalDays: z.number().int().min(7).max(730),
      lastServiceAt: z.string().datetime().optional(),
      assignedTechnicianId: z.string().optional(),
      checklistRef: z.string().trim().max(200).optional(),
    })
    .parse(req.body);

  const eq = await Equipment.findById(data.equipmentId);
  if (!eq) throw new AppError("Equipment not found", 404);

  const scope = getManagerCategoryFilter(req.user);
  if (scope && eq.category !== scope) {
    throw new AppError(`Forbidden: you can only schedule ${scope} equipment`, 403);
  }

  const baseDate = data.lastServiceAt ? new Date(data.lastServiceAt) : new Date();
  const nextServiceAt = new Date(baseDate.getTime() + data.intervalDays * 86400000);

  const schedule = await MaintenanceSchedule.create({
    equipmentId: eq._id,
    category: eq.category,
    intervalDays: data.intervalDays,
    lastServiceAt: data.lastServiceAt ? baseDate : null,
    nextServiceAt,
    assignedTechnicianId: data.assignedTechnicianId || null,
    checklistRef: data.checklistRef || "",
  });
  res.status(201).json({ success: true, schedule });
});

export const completeMaintenanceSchedule = asyncHandler(async (req, res) => {
  const { hourMeterReading } = z
    .object({ hourMeterReading: z.number().min(0).optional() })
    .parse(req.body || {});

  const schedule = await MaintenanceSchedule.findById(req.params.id);
  if (!schedule) throw new AppError("Maintenance schedule not found", 404);

  const scope = getManagerCategoryFilter(req.user);
  if (scope && schedule.category !== scope) throw new AppError("Forbidden", 403);

  const now = new Date();
  schedule.lastServiceAt = now;
  schedule.nextServiceAt = new Date(now.getTime() + schedule.intervalDays * 86400000);
  if (schedule.hourInterval && hourMeterReading !== undefined) {
    schedule.lastHourMeter = hourMeterReading;
    schedule.nextDueHourMeter = hourMeterReading + schedule.hourInterval;
  }
  await schedule.save();
  res.json({ success: true, schedule });
});

// --- Customers List (Manager & Super Admin) ---
export const listCustomers = asyncHandler(async (_req, res) => {
  const customers = await User.find({ role: "customer" })
    .select("name email phone address isActive createdAt")
    .sort({ createdAt: -1 });
  res.json({ success: true, customers });
});

// --- Product Inquiries (Manager & Super Admin) ---
export const listInquiries = asyncHandler(async (_req, res) => {
  const inquiries = await ProductInquiry.find()
    .populate("partId", "name sku brand")
    .sort({ createdAt: -1 })
    .limit(100);
  res.json({ success: true, inquiries });
});

export const updateInquiryStatus = asyncHandler(async (req, res) => {
  const data = z
    .object({
      status: z.enum(["New", "Contacted", "Quoted", "Closed"]),
      notes: z.string().trim().max(1000).optional(),
    })
    .parse(req.body);

  const inquiry = await ProductInquiry.findByIdAndUpdate(
    req.params.id,
    { $set: { ...data, handledBy: req.user._id } },
    { new: true }
  );
  if (!inquiry) throw new AppError("Inquiry not found", 404);
  res.json({ success: true, inquiry });
});
