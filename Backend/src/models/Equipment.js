import mongoose from "mongoose";
import { CATEGORIES } from "./User.js";

const equipmentSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    brand: { type: String, required: true, trim: true, maxlength: 80 },
    model: { type: String, required: true, trim: true, maxlength: 80 },
    capacity: { type: String, trim: true, default: "" }, // e.g. "1.5 ton" or "100 kVA"
    location: { type: String, required: true, trim: true, maxlength: 200 },
    warrantyDetails: { type: String, trim: true, default: "" },
    isArchived: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

const Equipment =
  mongoose.models.Equipment || mongoose.model("Equipment", equipmentSchema);
export default Equipment;
