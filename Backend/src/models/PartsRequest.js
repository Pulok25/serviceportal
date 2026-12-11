import mongoose from "mongoose";

export const PROCUREMENT_STATUSES = [
  "Requested",
  "Procurement Required",
  "RFQ Sent",
  "Quotation Received",
  "Under Review",
  "Approved",
  "PO Issued",
  "Ordered",
  "Confirmed",
  "Partially Received",
  "Received",
  "Customer Informed",
  "Delivered",
  "Rejected",
  "Cancelled",
];

const partsRequestItemSchema = new mongoose.Schema(
  {
    partId: { type: mongoose.Schema.Types.ObjectId, ref: "PartCatalog", default: null },
    partName: { type: String, required: true, trim: true },
    oemPartNumber: { type: String, trim: true, default: "" },
    modelNumber: { type: String, trim: true, default: "" },
    quantity: { type: Number, required: true, min: 1 },
    notes: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const partsRequestSchema = new mongoose.Schema(
  {
    requestNumber: { type: String, required: true, unique: true, index: true },
    requestType: {
      type: String,
      enum: ["customer_order", "service_job", "stock_replenishment"],
      default: "customer_order",
    },
    procurementScenario: {
      type: String,
      enum: ["in_stock", "normal_unavailable", "model_based"],
      default: "normal_unavailable",
    },
    estimatedLeadTime: { type: String, trim: true, default: "1-2 days" },
    serviceRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceRequest",
      default: null,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    equipmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Equipment",
      default: null,
    },
    generatorBrand: { type: String, trim: true, default: "" },
    engineModel: { type: String, trim: true, default: "" },
    engineSerialNumber: { type: String, trim: true, default: "" },
    items: { type: [partsRequestItemSchema], required: true },
    status: {
      type: String,
      enum: PROCUREMENT_STATUSES,
      default: "Requested",
      index: true,
    },
    expectedArrivalDate: { type: Date, default: null },
    customerInformedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    requestedByRole: { type: String, required: true },
    operationalNotes: { type: String, trim: true, default: "" },
    statusHistory: [
      {
        status: { type: String, enum: PROCUREMENT_STATUSES, required: true },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        changedAt: { type: Date, default: Date.now },
        note: { type: String, default: "" },
      },
    ],
  },
  { timestamps: true }
);

const PartsRequest =
  mongoose.models.PartsRequest || mongoose.model("PartsRequest", partsRequestSchema);
export default PartsRequest;
