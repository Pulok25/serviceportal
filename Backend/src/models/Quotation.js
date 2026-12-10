import mongoose from "mongoose";

const quotationSchema = new mongoose.Schema(
  {
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceRequest",
      required: true,
      index: true,
    },
    diagnosisId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DiagnosisReport",
      required: true,
    },
    preparedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    items: [
      {
        partId: { type: mongoose.Schema.Types.ObjectId, ref: "PartCatalog", required: true },
        name: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        unitPrice: { type: Number, required: true, min: 0 },
      },
    ],
    labourCharge: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["sent", "accepted", "declined", "superseded"],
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
