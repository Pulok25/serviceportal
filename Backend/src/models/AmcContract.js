import mongoose from "mongoose";

const amcContractSchema = new mongoose.Schema(
  {
    contractNumber: { type: String, required: true, unique: true, index: true },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    contractType: {
      type: String,
      enum: ["monthly", "yearly"],
      required: true,
    },
    coveredGenerators: [
      { type: mongoose.Schema.Types.ObjectId, ref: "Equipment", required: true },
    ],
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true, index: true },
    serviceFrequencyDays: { type: Number, required: true, min: 7, default: 30 },
    includedTasks: { type: [String], default: [] },
    contractAmount: { type: Number, min: 0, default: 0 },
    status: {
      type: String,
      enum: ["Draft", "Active", "Expiring Soon", "Expired", "Cancelled"],
      default: "Active",
      index: true,
    },
    notes: { type: String, trim: true, default: "" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

const AmcContract =
  mongoose.models.AmcContract || mongoose.model("AmcContract", amcContractSchema);
export default AmcContract;
