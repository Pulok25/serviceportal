import mongoose from "mongoose";

const supplierPaymentSchema = new mongoose.Schema(
  {
    paymentNumber: { type: String, required: true, unique: true, index: true },
    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
      index: true,
    },
    purchaseOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PurchaseOrder",
      default: null,
    },
    grnId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GoodsReceivedNote",
      default: null,
    },
    supplierInvoiceNumber: { type: String, trim: true, default: "" },
    invoiceAmount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, required: true, min: 0 },
    dueAmount: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ["Cash", "BankTransfer", "bKash", "Nagad", "Cheque"],
      default: "BankTransfer",
    },
    paymentReference: { type: String, trim: true, default: "" },
    paymentStatus: {
      type: String,
      enum: ["Unpaid", "Partial", "Paid"],
      default: "Unpaid",
      index: true,
    },
    paidAt: { type: Date, default: Date.now },
    notes: { type: String, trim: true, default: "" },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

const SupplierPayment =
  mongoose.models.SupplierPayment ||
  mongoose.model("SupplierPayment", supplierPaymentSchema);
export default SupplierPayment;
