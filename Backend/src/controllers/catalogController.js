import { z } from "zod";
import ServiceType from "../models/ServiceType.js";
import PartCatalog, { PART_CONDITIONS, PART_QUALITY_TYPES } from "../models/PartCatalog.js";
import StockMovement from "../models/StockMovement.js";
import { CATEGORIES } from "../models/User.js";
import { getManagerCategoryFilter } from "../middleware/auth.js";
import { adjustStock, withOptionalTransaction } from "../services/inventoryService.js";
import { recordAudit } from "../services/auditService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";

const serviceTypeSchema = z.object({
  code: z.enum(["installation", "maintenance", "repair", "inspection", "load_test"]),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
  category: z.enum(CATEGORIES),
  defaultDurationMinutes: z.number().int().min(15).max(480).default(90),
  indicativePrice: z.string().trim().max(60).optional(),
});

const partSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(5000).optional(),
  imageUrl: z.string().trim().max(1000000).optional(),
  sku: z.string().trim().max(80).optional(),
  partCategory: z.string().trim().max(80).optional(),
  brand: z.string().trim().min(1).max(80),
  category: z.enum(CATEGORIES),
  modelNumber: z.string().trim().max(100).optional(),
  oemPartNumber: z.string().trim().max(100).optional(),
  aftermarketPartNumber: z.string().trim().max(100).optional(),
  compatibleGeneratorBrands: z.array(z.string().trim()).optional(),
  compatibleEngineModels: z.array(z.string().trim()).optional(),
  compatibleSerialRange: z.string().trim().max(120).optional(),
  condition: z.enum(PART_CONDITIONS).optional(),
  qualityType: z.enum(PART_QUALITY_TYPES).optional(),
  warrantyMonths: z.number().int().min(0).max(120).optional(),
  importerName: z.string("Importer name is required").trim().min(1, "Importer name is required").max(120),
  batchNumber: z.string("Batch number is required").trim().min(1, "Batch number is required").max(80),
  stockQuantity: z.number().int().min(0).optional(),
  unitPrice: z.number().min(0),
});

function sanitizePartForRole(partDoc, role) {
  const obj = partDoc.toJSON ? partDoc.toJSON() : { ...partDoc };
  if (role === "technician" || role === "visitor") {
    delete obj.unitPrice;
  }
  if (role === "visitor") {
    delete obj.importerName;
    delete obj.batchNumber;
  }
  return obj;
}

export const listServiceTypes = asyncHandler(async (req, res) => {
  const filter = { isActive: true };
  if (req.query.category && CATEGORIES.includes(req.query.category)) {
    filter.category = req.query.category;
  }
  const serviceTypes = await ServiceType.find(filter).sort({ category: 1, name: 1 });
  res.json({ success: true, serviceTypes });
});

export const createServiceType = asyncHandler(async (req, res) => {
  const data = serviceTypeSchema.parse(req.body);
  const scope = getManagerCategoryFilter(req.user);
  if (scope && data.category !== scope) {
    throw new AppError(`Forbidden: you can only manage ${scope} service types`, 403);
  }
  try {
    const item = await ServiceType.create(data);
    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "SERVICE_TYPE_CREATED",
      entityType: "ServiceType",
      entityId: item._id,
      newValues: { name: item.name, category: item.category, code: item.code, indicativePrice: item.indicativePrice },
      ip: req.ip || "",
    });
    res.status(201).json({ success: true, serviceType: item });
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError(
        "A service with this type code and category already exists. Edit the existing service to update its details or price.",
        409
      );
    }
    throw err;
  }
});

export const updateServiceType = asyncHandler(async (req, res) => {
  const data = serviceTypeSchema
    .partial()
    .extend({ isActive: z.boolean().optional() })
    .parse(req.body);

  const serviceType = await ServiceType.findById(req.params.id);
  if (!serviceType) throw new AppError("Service type not found", 404);

  const oldValues = {
    name: serviceType.name,
    description: serviceType.description,
    indicativePrice: serviceType.indicativePrice,
    isActive: serviceType.isActive,
  };

  Object.assign(serviceType, data);
  try {
    await serviceType.save();
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError("A service with this type code and category already exists.", 409);
    }
    throw err;
  }

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: "SERVICE_TYPE_UPDATED",
    entityType: "ServiceType",
    entityId: serviceType._id,
    oldValues,
    newValues: data,
    ip: req.ip || "",
  });

  res.json({ success: true, serviceType });
});

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const listParts = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.includeInactive !== "true" || req.user.role !== "super_admin") {
    filter.isActive = true;
  }
  const scope = getManagerCategoryFilter(req.user);
  if (scope) {
    filter.category = scope;
  } else if (req.query.category && CATEGORIES.includes(req.query.category)) {
    filter.category = req.query.category;
  }
  if (req.query.brand) {
    filter.brand = { $regex: escapeRegex(String(req.query.brand).trim()), $options: "i" };
  }
  if (req.query.q) {
    const q = escapeRegex(String(req.query.q).trim());
    filter.$or = [
      { name: { $regex: q, $options: "i" } },
      { sku: { $regex: q, $options: "i" } },
      { oemPartNumber: { $regex: q, $options: "i" } },
      { aftermarketPartNumber: { $regex: q, $options: "i" } },
      { modelNumber: { $regex: q, $options: "i" } },
      { brand: { $regex: q, $options: "i" } },
    ];
  }

  const rawParts = await PartCatalog.find(filter).sort({ category: 1, name: 1 });
  const parts = rawParts.map((p) => sanitizePartForRole(p, req.user.role));
  res.json({ success: true, parts });
});

export const getPartById = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role !== "super_admin") {
    filter.isActive = true;
  }
  const part = await PartCatalog.findOne(filter);
  if (!part) throw new AppError("Product not found", 404);
  res.json({ success: true, part: sanitizePartForRole(part, req.user.role) });
});

export const createPart = asyncHandler(async (req, res) => {
  const data = partSchema.parse(req.body);
  const part = await PartCatalog.create(data);
  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: "PRODUCT_CREATED",
    entityType: "PartCatalog",
    entityId: part._id,
    newValues: { name: part.name, sku: part.sku, unitPrice: part.unitPrice, stockQuantity: part.stockQuantity },
    ip: req.ip || "",
  });
  res.status(201).json({ success: true, part });
});

export const updatePart = asyncHandler(async (req, res) => {
  const data = partSchema.partial().extend({ isActive: z.boolean().optional() }).parse(req.body);
  const part = await PartCatalog.findById(req.params.id);
  if (!part) throw new AppError("Product not found", 404);

  const oldValues = { name: part.name, unitPrice: part.unitPrice, isActive: part.isActive };
  // Prevent silent stockQuantity overwrite without movement log
  const { stockQuantity: _ignoredStock, ...safeData } = data;
  Object.assign(part, safeData);
  await part.save();

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: "PRODUCT_UPDATED",
    entityType: "PartCatalog",
    entityId: part._id,
    oldValues,
    newValues: safeData,
    ip: req.ip || "",
  });

  res.json({ success: true, part });
});

export const deactivatePart = asyncHandler(async (req, res) => {
  const part = await PartCatalog.findByIdAndUpdate(
    req.params.id,
    { $set: { isActive: false } },
    { new: true }
  );
  if (!part) throw new AppError("Product not found", 404);

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: "PRODUCT_DEACTIVATED",
    entityType: "PartCatalog",
    entityId: part._id,
    ip: req.ip || "",
  });

  res.json({ success: true, part });
});

export const adjustPartStock = asyncHandler(async (req, res) => {
  const { delta, reason } = z
    .object({
      delta: z.number().int().refine((n) => n !== 0, "Delta cannot be zero"),
      reason: z.string().trim().min(3, "Reason is required").max(300),
    })
    .parse(req.body);

  const updated = await withOptionalTransaction((session) =>
    adjustStock({
      partId: req.params.id,
      delta,
      reason,
      performedBy: req.user._id,
      session,
    })
  );

  res.json({ success: true, part: updated });
});

export const listStockMovements = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.partId) filter.partId = req.query.partId;
  const movements = await StockMovement.find(filter)
    .populate("partId", "name sku brand oemPartNumber")
    .populate("performedBy", "name role")
    .sort({ createdAt: -1 })
    .limit(200);
  res.json({ success: true, movements });
});
