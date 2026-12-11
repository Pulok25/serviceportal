import mongoose from "mongoose";

const purchaseOrderSchema = new mongoose.Schema(
  {
    poNumber: { type: String, required: true, unique: true, index: true },
    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
      index: true,
    },
    partsRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PartsRequest",
      default: null,
      index: true,
    },
    supplierQuotationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SupplierQuotation",
      default: null,
    },
    items: [
      {
        partId: { type: mongoose.Schema.Types.ObjectId, ref: "PartCatalog", default: null },
        partName: { type: String, required: true, trim: true },
        oemPartNumber: { type: String, trim: true, default: "" },
        quantity: { type: Number, required: true, min: 1 },
        receivedQuantity: { type: Number, default: 0, min: 0 },
        unitPurchasePrice: { type: Number, required: true, min: 0 },
        totalPurchasePrice: { type: Number, required: true, min: 0 },
      },
    ],
    totalAmount: { type: Number, required: true, min: 0 },
    expectedArrivalDate: { type: Date, default: null },
    status: {
      type: String,
      enum: [
        "Draft",
        "PO Issued",
        "Ordered",
        "Confirmed",
        "Partially Received",
        "Received",
        "Cancelled",
      ],
      default: "PO Issued",
      index: true,
    },
    notes: { type: String, trim: true, default: "" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

const PurchaseOrder =
  mongoose.models.PurchaseOrder || mongoose.model("PurchaseOrder", purchaseOrderSchema);
export default PurchaseOrder;
