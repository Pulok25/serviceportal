import mongoose from "mongoose";
import { CATEGORIES } from "./User.js";

export const REQUEST_STATUSES = [
  "Submitted",
  "Under Review",
  "Approved",
  "Assigned",
  "Inspecting",
  "Inspection Report Submitted",
  "Quote Sent",
  "In Progress",
  "Waiting for Parts",
  "Pending",
  "Completed",
  "Reviewed",
  "Closed",
  "Rejected",
  "Quote Declined",
  "Cancelled",
];

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: REQUEST_STATUSES, required: true },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    changedAt: { type: Date, default: Date.now },
    note: { type: String, default: "" },
  },
  { _id: false }
);

const serviceRequestSchema = new mongoose.Schema(
  {
    requestId: { type: String, required: true, unique: true, index: true }, // e.g. GF-000001
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    equipmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Equipment",
      required: true,
    },
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    serviceType: {
      type: String,
      enum: ["installation", "maintenance", "monthly_maintenance", "yearly_maintenance", "repair", "inspection", "load_test"],
      required: true,
    },
    priority: {
      type: String,
      enum: ["Low", "Normal", "High", "Emergency"],
      default: "Normal",
    },
    bookingType: {
      type: String,
      enum: ["scheduled", "emergency"],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: "Submitted",
      index: true,
    },
    address: { type: String, required: true, trim: true },
    problemDescription: { type: String, required: true, trim: true },
    scheduledAt: { type: Date, default: null },
    scheduledEndAt: { type: Date, default: null },
    estimatedDurationMinutes: { type: Number, default: 90 },

    // Visit fee & TrxID verification (FR-56 to FR-58, BR-15)
    visitFeeAmount: { type: Number, required: true },
    visitFeePayment: {
      method: { type: String, enum: ["bKash", "Nagad", null], default: null },
      trxId: { type: String, trim: true, sparse: true, unique: true },
      senderNumber: { type: String, trim: true, default: "" },
      status: {
        type: String,
        enum: ["unpaid", "pending_verification", "verified", "rejected"],
        default: "unpaid",
      },
      verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
      verifiedAt: { type: Date, default: null },
      rejectionReason: { type: String, default: "" },
    },

    assignedTechnicianId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    idempotencyKey: { type: String, sparse: true, index: true },
    statusHistory: { type: [statusHistorySchema], default: [] },
    isArchived: { type: Boolean, default: false },
    // Technician earnings calculation fields (GENAC Fix)
    // Fixed Labour Payment = labourUnits × BDT 800
    labourUnits: { type: Number, default: null, min: 0 }, // Explicit labour units for earnings calculation
    servicingCharge: { type: Number, default: 0, min: 0 }, // Customer's servicing charge
    totalTechnicianEarnings: { type: Number, default: 0, min: 0 }, // (labourUnits × 800) + (servicingCharge × 0.45)
    beforeInspectionNotes: { type: String, trim: true, maxlength: 2000, default: "" },
    finalCondition: { type: String, trim: true, maxlength: 2000, default: "" },
    inspectionReportSubmittedAt: { type: Date, default: null },
    inspectionReportSubmittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    completionReportSubmittedAt: { type: Date, default: null },
    completionReportSubmittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    attachmentCount: { type: Number, default: 0, min: 0 },
    attachmentTotalBytes: { type: Number, default: 0, min: 0 },
    attachmentQuotaInitialized: { type: Boolean, default: false },
  },
  { timestamps: true }
);

serviceRequestSchema.index({ customerId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });

const ServiceRequest =
  mongoose.models.ServiceRequest ||
  mongoose.model("ServiceRequest", serviceRequestSchema);
export default ServiceRequest;
