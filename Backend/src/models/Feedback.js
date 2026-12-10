import mongoose from "mongoose";

const feedbackSchema = new mongoose.Schema(
  {
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceRequest",
      required: true,
      unique: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    technicianId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    rating: { type: Number, required: true, min: 1, max: 5 },
    remark: { type: String, trim: true, default: "" },
    isComplaint: { type: Boolean, default: false },
    complaintStatus: {
      type: String,
      enum: ["Open", "In Review", "Resolved", null],
      default: null,
    },
    escalatedToSuperAdmin: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const Feedback =
  mongoose.models.Feedback || mongoose.model("Feedback", feedbackSchema);
export default Feedback;
