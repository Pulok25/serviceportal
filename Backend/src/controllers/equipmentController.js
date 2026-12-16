import { z } from "zod";
import Equipment from "../models/Equipment.js";
import ServiceRequest from "../models/ServiceRequest.js";
import CompletionReport from "../models/CompletionReport.js";
import PartInstallation from "../models/PartInstallation.js";
import MaintenanceSchedule from "../models/MaintenanceSchedule.js";
import { CATEGORIES } from "../models/User.js";
import { getManagerCategoryFilter } from "../middleware/auth.js";
import { notifyRoles, notifyUser } from "../services/notificationService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";

const equipmentSchema = z.object({
  category: z.enum(CATEGORIES),
  brand: z.string().trim().min(1, "Brand is required").max(80),
  model: z.string().trim().min(1, "Model is required").max(80),
  capacity: z.string().trim().max(50).optional(),
  kvaCapacity: z.number().min(0).nullable().optional(),
  engineModel: z.string().trim().max(100).optional(),
  engineSerialNumber: z.string().trim().max(100).optional(),
  alternatorDetails: z.string().trim().max(200).optional(),
  installationDate: z.string().datetime().nullable().optional(),
  importDate: z.string().datetime().nullable().optional(),
  warrantyStartAt: z.string().datetime().nullable().optional(),
  warrantyEndAt: z.string().datetime().nullable().optional(),
  currentHourMeter: z.number().min(0).optional(),
  location: z.string().trim().min(2, "Location is required").max(200),
  warrantyDetails: z.string().trim().max(200).optional(),
});

export function computeWarrantyFields(data, existing = null) {
  const importDate = data.importDate !== undefined
    ? (data.importDate ? new Date(data.importDate) : null)
    : existing?.importDate || null;

  const warrantyStartAt = data.warrantyStartAt
    ? new Date(data.warrantyStartAt)
    : importDate || existing?.warrantyStartAt || null;

  let warrantyEndAt = data.warrantyEndAt
    ? new Date(data.warrantyEndAt)
    : existing?.warrantyEndAt || null;

  if (!data.warrantyEndAt && importDate) {
    const end = new Date(importDate);
    end.setMonth(end.getMonth() + 18);
    warrantyEndAt = end;
  }

  const category = data.category || existing?.category;
  const warrantyNeedsVerification =
    category === "Generator" && !importDate && !warrantyEndAt;

  return {
    importDate,
    warrantyStartAt,
    warrantyEndAt,
    warrantyNeedsVerification,
  };
}

export async function checkHourMeterMaintenanceReminders(equipment, newHourMeter) {
  if (equipment.category !== "Generator") return [];
  const alerts = [];
  const rules = [
    { type: "lube_oil_250h", interval: 250, label: "Engine Lube Oil Replacement (250h)" },
    { type: "fuel_filter_500h", interval: 500, label: "Fuel Filter Replacement (500h)" },
  ];

  for (const rule of rules) {
    let schedule = await MaintenanceSchedule.findOne({
      equipmentId: equipment._id,
      maintenanceType: rule.type,
      isArchived: false,
    });

    if (!schedule) {
      const nextDue = Math.ceil((newHourMeter + 1) / rule.interval) * rule.interval;
      schedule = await MaintenanceSchedule.create({
        equipmentId: equipment._id,
        category: equipment.category,
        intervalDays: 90,
        maintenanceType: rule.type,
        hourInterval: rule.interval,
        lastHourMeter: Math.floor(newHourMeter / rule.interval) * rule.interval,
        nextDueHourMeter: nextDue,
        nextServiceAt: new Date(Date.now() + 30 * 86400000),
        checklistRef: rule.label,
      });
    }

    if (schedule.nextDueHourMeter !== null && newHourMeter >= schedule.nextDueHourMeter) {
      alerts.push(`${rule.label} is due at ${schedule.nextDueHourMeter}h (current: ${newHourMeter}h)`);
      await notifyUser({
        userId: equipment.ownerId,
        type: "MAINTENANCE_DUE",
        title: `${rule.label} Due`,
        message: `Generator ${equipment.brand} ${equipment.model} reached ${newHourMeter} hours. ${rule.label} is due.`,
        relatedEntityType: "Equipment",
        relatedEntityId: equipment._id,
      });
      await notifyRoles({
        roles: ["generator_manager", "super_admin"],
        type: "MAINTENANCE_DUE",
        title: `${rule.label} Due`,
        message: `Generator ${equipment.brand} ${equipment.model} (${equipment.location}) reached ${newHourMeter}h.`,
        relatedEntityType: "Equipment",
        relatedEntityId: equipment._id,
      });
    }
  }
  return alerts;
}

export const listMyEquipment = asyncHandler(async (req, res) => {
  const equipment = await Equipment.find({
    ownerId: req.user._id,
    isArchived: false,
  }).sort({ createdAt: -1 });
  res.json({ success: true, equipment });
});

export const listAllEquipment = asyncHandler(async (req, res) => {
  const filter = { isArchived: false };
  const scope = getManagerCategoryFilter(req.user);
  if (scope) filter.category = scope;
  if (req.query.ownerId) filter.ownerId = req.query.ownerId;

  const equipment = await Equipment.find(filter)
    .populate("ownerId", "name email phone address")
    .sort({ createdAt: -1 });
  res.json({ success: true, equipment });
});

export const createEquipment = asyncHandler(async (req, res) => {
  const data = equipmentSchema.parse(req.body);
  const warranty = computeWarrantyFields(data);
  const item = await Equipment.create({
    ...data,
    ...warranty,
    installationDate: data.installationDate ? new Date(data.installationDate) : null,
    ownerId: req.user._id,
  });
  res.status(201).json({ success: true, equipment: item });
});

export const createEquipmentForCustomer = asyncHandler(async (req, res) => {
  const data = equipmentSchema
    .extend({ ownerId: z.string() })
    .parse(req.body);
  const scope = getManagerCategoryFilter(req.user);
  if (scope && data.category !== scope) {
    throw new AppError(`Forbidden: you can only register ${scope} equipment`, 403);
  }
  const warranty = computeWarrantyFields(data);
  const item = await Equipment.create({
    ...data,
    ...warranty,
    installationDate: data.installationDate ? new Date(data.installationDate) : null,
  });
  res.status(201).json({ success: true, equipment: item });
});

export const updateEquipment = asyncHandler(async (req, res) => {
  const data = equipmentSchema.partial().parse(req.body);
  const filter = { _id: req.params.id, isArchived: false };
  if (req.user.role === "customer") {
    filter.ownerId = req.user._id;
  }
  const item = await Equipment.findOne(filter);
  if (!item) throw new AppError("Equipment not found", 404);

  const scope = getManagerCategoryFilter(req.user);
  const updatedCategory = data.category ?? item.category;
  if (scope && updatedCategory !== scope) {
    throw new AppError("Forbidden: outside your equipment category", 403);
  }

  const warranty = computeWarrantyFields(data, item);
  Object.assign(item, data, warranty);
  if (data.installationDate !== undefined) {
    item.installationDate = data.installationDate ? new Date(data.installationDate) : null;
  }
  await item.save();
  res.json({ success: true, equipment: item });
});

export const updateHourMeter = asyncHandler(async (req, res) => {
  const { currentHourMeter } = z
    .object({ currentHourMeter: z.number().min(0) })
    .parse(req.body);

  const eq = await Equipment.findOne({ _id: req.params.id, isArchived: false });
  if (!eq) throw new AppError("Equipment not found", 404);

  if (req.user.role === "technician") {
    const hasAssignedJob = await ServiceRequest.exists({
      equipmentId: eq._id,
      assignedTechnicianId: req.user._id,
      status: { $in: ["Assigned", "Inspecting", "In Progress", "Pending", "Waiting for Parts"] },
    });
    if (!hasAssignedJob) {
      throw new AppError("Forbidden: no active assigned job for this equipment", 403);
    }
  } else {
    const scope = getManagerCategoryFilter(req.user);
    if (scope && eq.category !== scope) throw new AppError("Forbidden", 403);
  }

  if (currentHourMeter < (eq.currentHourMeter || 0)) {
    throw new AppError("Hour-meter reading cannot be less than previous reading", 400);
  }

  eq.currentHourMeter = currentHourMeter;
  await eq.save();

  const maintenanceAlerts = await checkHourMeterMaintenanceReminders(eq, currentHourMeter);
  res.json({ success: true, equipment: eq, maintenanceAlerts });
});

export const getEquipmentHistory = asyncHandler(async (req, res) => {
  const eq = await Equipment.findById(req.params.id).populate("ownerId", "name phone email");
  if (!eq) throw new AppError("Equipment not found", 404);

  if (req.user.role === "customer" && !eq.ownerId._id.equals(req.user._id)) {
    throw new AppError("Forbidden", 403);
  }
  const scope = getManagerCategoryFilter(req.user);
  if (scope && eq.category !== scope) throw new AppError("Forbidden", 403);

  const requests = await ServiceRequest.find({ equipmentId: eq._id })
    .populate("assignedTechnicianId", "name")
    .sort({ createdAt: -1 });
  const requestIds = requests.map((r) => r._id);

  const [completions, installations, schedules] = await Promise.all([
    CompletionReport.find({ requestId: { $in: requestIds } }),
    PartInstallation.find({ requestId: { $in: requestIds } }).populate("partId", "name sku brand"),
    MaintenanceSchedule.find({ equipmentId: eq._id, isArchived: false }),
  ]);

  res.json({
    success: true,
    equipment: eq,
    serviceRequests: requests,
    completionReports: completions,
    partInstallations: installations,
    maintenanceSchedules: schedules,
  });
});

export const archiveEquipment = asyncHandler(async (req, res) => {
  const item = await Equipment.findOneAndUpdate(
    { _id: req.params.id, ownerId: req.user._id, isArchived: false },
    { $set: { isArchived: true } },
    { new: true }
  );
  if (!item) throw new AppError("Equipment not found", 404);
  res.json({ success: true, message: "Equipment archived" });
});
