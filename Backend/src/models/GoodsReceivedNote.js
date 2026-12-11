import mongoose from "mongoose";

const goodsReceivedNoteSchema = new mongoose.Schema(
  {
    grnNumber: { type: String, required: true, unique: true, index: true },
    purchaseOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PurchaseOrder",
      required: true,
      index: true,
    },
    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
    },
    partsRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PartsRequest",
      default: null,
    },
    items: [
      {
        partId: { type: mongoose.Schema.Types.ObjectId, ref: "PartCatalog", default: null },
        partName: { type: String, required: true, trim: true },
        orderedQuantity: { type: Number, required: true, min: 1 },
        receivedQuantity: { type: Number, required: true, min: 0 },
        unitPurchasePrice: { type: Number, required: true, min: 0 },
      },
    ],
    totalPurchaseCost: { type: Number, required: true, min: 0 },
    supplierInvoiceNumber: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ["Draft", "Approved"],
      default: "Draft",
      index: true,
    },
    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    receivedAt: { type: Date, default: Date.now },
    notes: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

const GoodsReceivedNote =
  mongoose.models.GoodsReceivedNote ||
  mongoose.model("GoodsReceivedNote", goodsReceivedNoteSchema);
export default GoodsReceivedNote;
