import mongoose from "mongoose";

const systemSettingsSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      default: "global",
      unique: true,
      immutable: true,
    },
    operatorName: { type: String, default: "GenacFix" },
    companyCancelRefundDays: { type: Number, default: 7 },
    scheduledVisitFee: { type: Number, default: 500 },
    emergencyVisitFee: { type: Number, default: 1000 },
    headTechnicianCharge: { type: Number, default: 1000, min: 0 },
    labourCharge: { type: Number, default: 800, min: 0 },
    emergencyStartHour: { type: String, default: "10:00" },
    emergencyEndHour: { type: String, default: "18:00" },
    paymentNumber: { type: String, default: "" },
    whatsappNumber: { type: String, default: "" },
    vatRate: { type: Number, default: null }, // To be confirmed with client
    labourWarrantyMonths: {
      routine: { type: Number, default: 1 },
      repair: { type: Number, default: 3 },
      installation: { type: Number, default: 6 },
    },
    agreementVersion: { type: String, default: "1.0" },
    privacyVersion: { type: String, default: "1.0" },
    // Unresolved [FILL] legal clauses kept explicit until legal review
    cancellationAfterAssignedFee: { type: String, default: "[FILL: pending business decision]" },
    noShowRescheduleException: { type: String, default: "[FILL: pending business decision]" },
    importerWarrantyTerms: { type: String, default: "[FILL: importer warranty terms]" },
    retentionPeriod: { type: String, default: "[FILL: retention period]" },
    liabilityClause: {
      type: String,
      default: "[FILL: limitation of liability clause, to be written by a legal adviser.]",
    },
  },
  { timestamps: true }
);

const SystemSettings =
  mongoose.models.SystemSettings ||
  mongoose.model("SystemSettings", systemSettingsSchema);
export default SystemSettings;
