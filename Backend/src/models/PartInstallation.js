import mongoose from "mongoose";

const partInstallationSchema = new mongoose.Schema(
  {
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceRequest",
      required: true,
      index: true,
    },
    partId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PartCatalog",
      required: true,
    },
    technicianId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    serialOrBatchNumber: { type: String, required: true, trim: true },
    oldPartReturnedToCustomer: { type: Boolean, default: false },
    batchMismatchFlag: { type: Boolean, default: false },
    photos: { type: [String], default: [] },
  },
  { timestamps: true }
);

const PartInstallation =
  mongoose.models.PartInstallation ||
  mongoose.model("PartInstallation", partInstallationSchema);
export default PartInstallation;
