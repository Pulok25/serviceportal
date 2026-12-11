import mongoose from "mongoose";
import { CATEGORIES } from "./User.js";

export const PART_CONDITIONS = ["New", "Refurbished", "OEM"];
export const PART_QUALITY_TYPES = ["OEM", "Genuine", "Aftermarket"];

const partCatalogSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    imageUrl: { type: String, trim: true, default: "" },
    sku: { type: String, trim: true, unique: true, sparse: true, index: true },
    partCategory: { type: String, trim: true, default: "General Spare Part" },
    brand: { type: String, required: true, trim: true, index: true },
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    modelNumber: { type: String, trim: true, default: "" },
    oemPartNumber: { type: String, trim: true, default: "", index: true },
    aftermarketPartNumber: { type: String, trim: true, default: "" },
    compatibleGeneratorBrands: { type: [String], default: [] },
    compatibleEngineModels: { type: [String], default: [] },
    compatibleSerialRange: { type: String, trim: true, default: "" },
    condition: { type: String, enum: PART_CONDITIONS, default: "New" },
    qualityType: { type: String, enum: PART_QUALITY_TYPES, default: "OEM" },
    warrantyMonths: { type: Number, min: 0, default: 6 },
    importerName: { type: String, trim: true, default: "" },
    batchNumber: { type: String, trim: true, default: "" },
    stockQuantity: { type: Number, default: 0, min: 0 },
    reservedQuantity: { type: Number, default: 0, min: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

partCatalogSchema.virtual("availableStock").get(function () {
  return Math.max(0, (this.stockQuantity || 0) - (this.reservedQuantity || 0));
});

partCatalogSchema.virtual("availabilityStatus").get(function () {
  return this.availableStock > 0 ? "In Stock" : "Out of Stock";
});

const PartCatalog =
  mongoose.models.PartCatalog ||
  mongoose.model("PartCatalog", partCatalogSchema);
export default PartCatalog;
