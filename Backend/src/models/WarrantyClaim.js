import mongoose from "mongoose";

const warrantyClaimSchema = new mongoose.Schema(
  {
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceRequest",
      required: true,
      index: true,
    },
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      required: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    claimType: { type: String, enum: ["labour", "parts"], required: true },
    installedPartId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PartInstallation",
      default: null,
    },
    description: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["Open", "In Review", "Approved Revisit", "Approved Refund", "Sent to Importer", "Resolved", "Rejected"],
      default: "Open",
      index: true,
    },
    technicianAtFault: { type: Boolean, default: false },
    resolutionNote: { type: String, default: "" },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

const WarrantyClaim =
  mongoose.models.WarrantyClaim ||
  mongoose.model("WarrantyClaim", warrantyClaimSchema);
export default WarrantyClaim;
