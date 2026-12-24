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
    workPerformed: { type: String, trim: true, default: "" },
    hourMeterReading: { type: Number, default: null },
    serviceNotes: { type: String, trim: true, maxlength: 2000, default: "" },
    finalCondition: { type: String, trim: true, maxlength: 2000, default: "" },
    photos: { type: [String], default: [] },
    completedAt: { type: Date, default: null },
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
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    manualReviewRequired: { type: Boolean, default: false, index: true },
    manualReviewReasons: { type: [String], default: [] },
    adminApproved: { type: Boolean, default: false },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    approvedAt: { type: Date, default: null },
    approvedReason: { type: String, default: "" },
    paymentRecorded: { type: Boolean, default: false },
    // Payment record fields (GENAC Fix)
    // Unique only when a TrxID is actually recorded. An empty string is stored as "no value"
    // so that reports without a payment do not collide with each other in the unique index.
    paymentTrxId: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
      set: (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    },
    paymentMethod: { type: String, enum: ["bKash", "Nagad", "Bank Transfer", "Cash", ""], default: "" },
    paymentSenderNumber: { type: String, trim: true, default: "" },
    paymentNotes: { type: String, trim: true, default: "" },
    paymentRecordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    paymentRecordedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const CompletionReport =
  mongoose.models.CompletionReport ||
  mongoose.model("CompletionReport", completionReportSchema);
export default CompletionReport;
