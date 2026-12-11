import { z } from "zod";
import AmcContract from "../models/AmcContract.js";
import MaintenanceSchedule from "../models/MaintenanceSchedule.js";
import Equipment from "../models/Equipment.js";
import { nextSequence } from "../models/Counter.js";
import { notifyUser } from "../services/notificationService.js";
import { recordAudit } from "../services/auditService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";

export const listAmcContracts = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role === "customer") {
    filter.customerId = req.user._id;
  }
  if (req.query.status) filter.status = req.query.status;

  const contracts = await AmcContract.find(filter)
    .populate("customerId", "name email phone")
    .populate("coveredGenerators", "brand model kvaCapacity location currentHourMeter")
    .sort({ createdAt: -1 });
  res.json({ success: true, contracts });
});

export const createAmcContract = asyncHandler(async (req, res) => {
  const data = z
    .object({
      customerId: z.string(),
      contractType: z.enum(["monthly", "yearly"]),
      coveredGenerators: z.array(z.string()).min(1),
      startDate: z.string().datetime(),
      endDate: z.string().datetime(),
      serviceFrequencyDays: z.number().int().min(7).max(365).optional(),
      includedTasks: z.array(z.string().trim()).default([]),
      contractAmount: z.number().min(0).default(0),
      notes: z.string().trim().max(1000).optional(),
    })
    .parse(req.body);

  const start = new Date(data.startDate);
  const end = new Date(data.endDate);
  if (end <= start) throw new AppError("End date must be after start date", 400);

  const freq = data.serviceFrequencyDays || (data.contractType === "monthly" ? 30 : 90);
  const seq = await nextSequence("amcContract");
  const contractNumber = `AMC-${String(seq).padStart(6, "0")}`;

  const contract = await AmcContract.create({
    contractNumber,
    customerId: data.customerId,
    contractType: data.contractType,
    coveredGenerators: data.coveredGenerators,
    startDate: start,
    endDate: end,
    serviceFrequencyDays: freq,
    includedTasks: data.includedTasks,
    contractAmount: data.contractAmount,
    status: "Active",
    notes: data.notes || "",
    createdBy: req.user._id,
  });

  // Create maintenance schedules for each covered generator
  const nextServiceAt = new Date(start.getTime() + freq * 86400000);
  for (const eqId of data.coveredGenerators) {
    const eq = await Equipment.findById(eqId);
    if (eq) {
      await MaintenanceSchedule.create({
        equipmentId: eq._id,
        category: eq.category,
        intervalDays: freq,
        maintenanceType: "amc",
        amcContractId: contract._id,
        nextServiceAt,
        checklistRef: `AMC ${contractNumber} (${data.contractType})`,
      });
    }
  }

  await notifyUser({
    userId: data.customerId,
    type: "AMC_CREATED",
    title: `AMC Contract ${contractNumber} Activated`,
    message: `Your ${data.contractType} AMC contract (${contractNumber}) is now active.`,
    relatedEntityType: "AmcContract",
    relatedEntityId: contract._id,
  });

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: "AMC_CREATED",
    entityType: "AmcContract",
    entityId: contractNumber,
    newValues: { customerId: data.customerId, contractType: data.contractType, contractAmount: data.contractAmount },
    ip: req.ip || "",
  });

  res.status(201).json({ success: true, contract });
});

export const updateAmcStatus = asyncHandler(async (req, res) => {
  const { status } = z
    .object({ status: z.enum(["Draft", "Active", "Expiring Soon", "Expired", "Cancelled"]) })
    .parse(req.body);
  const contract = await AmcContract.findByIdAndUpdate(
    req.params.id,
    { $set: { status } },
    { new: true }
  );
  if (!contract) throw new AppError("AMC contract not found", 404);
  res.json({ success: true, contract });
});
