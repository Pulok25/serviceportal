import mongoose from "mongoose";
import { CATEGORIES } from "./User.js";

const partCatalogSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    brand: { type: String, required: true, trim: true },
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    importerName: { type: String, required: true, trim: true },
    batchNumber: { type: String, required: true, trim: true },
    unitPrice: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const PartCatalog =
  mongoose.models.PartCatalog ||
  mongoose.model("PartCatalog", partCatalogSchema);
export default PartCatalog;
