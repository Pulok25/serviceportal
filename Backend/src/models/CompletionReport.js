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
    // Commission/earnings snapshot (GENAC Fix)
    // Commission record: immutable snapshot at time of completion submission
    // totalEarnings = (assignedLabourUnits × 800) + (servicingCharge × 0.45)
    totalEarnings: { type: Number, default: 0, min: 0 }, // Total earnings in BDT
    fixedLabourPayment: { type: Number, default: 0, min: 0 }, // labourUnits × 800
    servicingCommission: { type: Number, default: 0, min: 0 }, // 45% of servicingCharge
    assignedLabourUnits: { type: Number, default: 0, min: 0 }, // Labour units reported
    servicingChargeAtSubmission: { type: Number, default: 0, min: 0 }, // Servicing charge snapshot
    // Commission record metadata
    commissionRecorded: { type: Boolean, default: false }, // Whether admin has approved/commission recorded
    duplicateCheck: { type: String, default: "" }, // RequestId for duplicate prevention
    // Approval workflow fields
    adminApproved: { type: Boolean, default: false },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    approvedAt: { type: Date, default: null },
    approvedReason: { type: String, default: "" },
    paymentRecorded: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const CompletionReport =
  mongoose.models.CompletionReport ||
  mongoose.model("CompletionReport", completionReportSchema);
export default CompletionReport;
