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
    kvaCapacity: { type: Number, min: 0, default: null },
    engineModel: { type: String, trim: true, default: "" },
    engineSerialNumber: { type: String, trim: true, default: "" },
    alternatorDetails: { type: String, trim: true, default: "" },
    installationDate: { type: Date, default: null },
    importDate: { type: Date, default: null },
    warrantyStartAt: { type: Date, default: null },
    warrantyEndAt: { type: Date, default: null },
    warrantyNeedsVerification: { type: Boolean, default: false },
    currentHourMeter: { type: Number, min: 0, default: 0 },
    location: { type: String, required: true, trim: true, maxlength: 200 },
    warrantyDetails: { type: String, trim: true, default: "" },
    isArchived: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

const Equipment =
  mongoose.models.Equipment || mongoose.model("Equipment", equipmentSchema);
export default Equipment;
