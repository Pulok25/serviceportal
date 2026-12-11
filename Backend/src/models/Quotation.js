import mongoose from "mongoose";

const quotationSchema = new mongoose.Schema(
  {
    quotationNumber: { type: String, trim: true, index: true },
    quotationType: {
      type: String,
      enum: ["service", "parts", "combined"],
      default: "service",
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceRequest",
      default: null,
      index: true,
    },
    diagnosisId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DiagnosisReport",
      default: null,
    },
    preparedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    items: [
      {
        partId: { type: mongoose.Schema.Types.ObjectId, ref: "PartCatalog", default: null },
        name: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        unitPrice: { type: Number, required: true, min: 0 },
      },
    ],
    headTechnicianCharge: { type: Number, default: 0, min: 0 },
    labourCharge: { type: Number, default: 0, min: 0 },
    transportationCost: { type: Number, default: 0, min: 0 },
    otherCharges: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, default: 0, min: 0 },
    notes: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ["requested", "draft", "sent", "accepted", "declined", "superseded"],
      default: "sent",
    },
    revisionNumber: { type: Number, default: 1 },
    decidedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const Quotation =
  mongoose.models.Quotation || mongoose.model("Quotation", quotationSchema);
export default Quotation;
