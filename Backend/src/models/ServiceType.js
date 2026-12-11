import mongoose from "mongoose";
import { CATEGORIES } from "./User.js";

const serviceTypeSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      enum: ["installation", "maintenance", "repair", "inspection", "load_test"],
    },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    defaultDurationMinutes: { type: Number, default: 90, min: 15 },
    indicativePrice: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

serviceTypeSchema.index({ code: 1, category: 1 }, { unique: true });

const ServiceType =
  mongoose.models.ServiceType ||
  mongoose.model("ServiceType", serviceTypeSchema);
export default ServiceType;
