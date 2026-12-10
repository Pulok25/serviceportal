import { z } from "zod";
import Equipment from "../models/Equipment.js";
import { CATEGORIES } from "../models/User.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";

const equipmentSchema = z.object({
  category: z.enum(CATEGORIES),
  brand: z.string().trim().min(1, "Brand is required").max(80),
  model: z.string().trim().min(1, "Model is required").max(80),
  capacity: z.string().trim().max(50).optional(),
  location: z.string().trim().min(2, "Location is required").max(200),
  warrantyDetails: z.string().trim().max(200).optional(),
});

export const listMyEquipment = asyncHandler(async (req, res) => {
  const equipment = await Equipment.find({
    ownerId: req.user._id,
    isArchived: false,
  }).sort({ createdAt: -1 });
  res.json({ success: true, equipment });
});

export const createEquipment = asyncHandler(async (req, res) => {
  const data = equipmentSchema.parse(req.body);
  const item = await Equipment.create({
    ...data,
    ownerId: req.user._id,
  });
  res.status(201).json({ success: true, equipment: item });
});

export const updateEquipment = asyncHandler(async (req, res) => {
  const data = equipmentSchema.partial().parse(req.body);
  const item = await Equipment.findOne({
    _id: req.params.id,
    ownerId: req.user._id,
    isArchived: false,
  });
  if (!item) throw new AppError("Equipment not found", 404);

  Object.assign(item, data);
  await item.save();
  res.json({ success: true, equipment: item });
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
