import mongoose from "mongoose";

const supplierQuotationSchema = new mongoose.Schema(
  {
    quotationNumber: { type: String, required: true, unique: true, index: true },
    partsRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PartsRequest",
      default: null,
      index: true,
    },
    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
      index: true,
    },
    items: [
      {
        partId: { type: mongoose.Schema.Types.ObjectId, ref: "PartCatalog", default: null },
        partName: { type: String, required: true, trim: true },
        oemPartNumber: { type: String, trim: true, default: "" },
        quantity: { type: Number, required: true, min: 1 },
        unitPurchasePrice: { type: Number, required: true, min: 0 },
        totalPurchasePrice: { type: Number, required: true, min: 0 },
      },
    ],
    totalAmount: { type: Number, required: true, min: 0 },
    leadTimeDays: { type: Number, min: 0, default: 2 },
    validUntil: { type: Date, default: null },
    status: {
      type: String,
      enum: ["Received", "Under Review", "Selected", "Rejected"],
      default: "Received",
      index: true,
    },
    notes: { type: String, trim: true, default: "" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

const SupplierQuotation =
  mongoose.models.SupplierQuotation ||
  mongoose.model("SupplierQuotation", supplierQuotationSchema);
export default SupplierQuotation;
