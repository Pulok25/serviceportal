import mongoose from "mongoose";

const diagnosisReportSchema = new mongoose.Schema(
  {
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceRequest",
      required: true,
      unique: true,
      index: true,
    },
    technicianId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    problemFound: { type: String, required: true, trim: true },
    rootCause: { type: String, required: true, trim: true },
    recommendedParts: [
      {
        partId: { type: mongoose.Schema.Types.ObjectId, ref: "PartCatalog", required: true },
        quantity: { type: Number, required: true, min: 1 },
      },
    ],
    estimatedLabour: { type: Number, required: true, min: 0 },
    hourMeterReading: { type: Number, min: 0, default: null },
    photos: { type: [String], default: [] },
  },
  { timestamps: true }
);

const DiagnosisReport =
  mongoose.models.DiagnosisReport ||
  mongoose.model("DiagnosisReport", diagnosisReportSchema);
export default DiagnosisReport;
