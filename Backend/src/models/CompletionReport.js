import mongoose from "mongoose";

const completionReportSchema = new mongoose.Schema(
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
    workPerformed: { type: String, required: true, trim: true },
    photos: { type: [String], default: [] },
    completedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const CompletionReport =
  mongoose.models.CompletionReport ||
  mongoose.model("CompletionReport", completionReportSchema);
export default CompletionReport;
