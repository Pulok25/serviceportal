import { z } from "zod";
import ServiceType from "../models/ServiceType.js";
import PartCatalog from "../models/PartCatalog.js";
import { CATEGORIES } from "../models/User.js";
import { getManagerCategoryFilter } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";

const serviceTypeSchema = z.object({
  code: z.enum(["installation", "maintenance", "repair", "inspection", "load_test"]),
  name: z.string().trim().min(2).max(100),
  category: z.enum(CATEGORIES),
  defaultDurationMinutes: z.number().int().min(15).max(480).default(90),
  indicativePrice: z.string().trim().max(60).optional(),
});

const partSchema = z.object({
  name: z.string().trim().min(2).max(120),
  brand: z.string().trim().min(1).max(80),
  category: z.enum(CATEGORIES),
  importerName: z.string().trim().min(2).max(120),
  batchNumber: z.string().trim().min(1).max(80),
  unitPrice: z.number().min(0),
});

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
  const item = await ServiceType.create(data);
  res.status(201).json({ success: true, serviceType: item });
});

export const listParts = asyncHandler(async (req, res) => {
  const filter = { isActive: true };
  const scope = getManagerCategoryFilter(req.user);
  if (scope) {
    filter.category = scope;
  } else if (req.query.category && CATEGORIES.includes(req.query.category)) {
    filter.category = req.query.category;
  }
  const parts = await PartCatalog.find(filter).sort({ category: 1, name: 1 });
  res.json({ success: true, parts });
});

export const createPart = asyncHandler(async (req, res) => {
  const data = partSchema.parse(req.body);
  const scope = getManagerCategoryFilter(req.user);
  if (scope && data.category !== scope) {
    throw new AppError(`Forbidden: you can only add ${scope} parts`, 403);
  }
  const part = await PartCatalog.create(data);
  res.status(201).json({ success: true, part });
});
