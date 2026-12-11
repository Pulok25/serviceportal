import mongoose from "mongoose";

const stockMovementSchema = new mongoose.Schema(
  {
    partId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PartCatalog",
      required: true,
      index: true,
    },
    movementType: {
      type: String,
      enum: ["addition", "deduction", "reservation", "release", "adjustment"],
      required: true,
      index: true,
    },
    quantity: { type: Number, required: true },
    previousOnHand: { type: Number, required: true },
    newOnHand: { type: Number, required: true },
    previousReserved: { type: Number, required: true },
    newReserved: { type: Number, required: true },
    referenceType: {
      type: String,
      enum: [
        "GRN",
        "Quotation",
        "Invoice",
        "ServiceRequest",
        "PartsRequest",
        "ManualAdjustment",
      ],
      required: true,
    },
    referenceId: { type: String, default: "" },
    reason: { type: String, trim: true, default: "" },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const StockMovement =
  mongoose.models.StockMovement || mongoose.model("StockMovement", stockMovementSchema);
export default StockMovement;
