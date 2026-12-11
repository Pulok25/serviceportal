import mongoose from "mongoose";

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, index: true }, // e.g. INV-000001
    invoiceType: {
      type: String,
      enum: ["service", "parts", "combined", "amc"],
      default: "service",
    },
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceRequest",
      default: null,
      index: true,
    },
    quotationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quotation",
      default: null,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["Draft", "Issued", "Paid", "Void"],
      default: "Draft",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["Unpaid", "Partial", "Paid", "Void"],
      default: "Unpaid",
      index: true,
    },
    items: [
      {
        description: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        unitPrice: { type: Number, required: true, min: 0 },
        total: { type: Number, required: true, min: 0 },
      },
    ],
    headTechnicianCharge: { type: Number, default: 0, min: 0 },
    labourCharge: { type: Number, default: 0, min: 0 },
    partsCost: { type: Number, default: 0, min: 0 },
    transportationCost: { type: Number, default: 0, min: 0 },
    otherCharges: { type: Number, default: 0, min: 0 },
    chargeRatesSnapshot: {
      headTechnicianCharge: { type: Number, default: 1000 },
      labourCharge: { type: Number, default: 800 },
    },
    visitFeeCredited: { type: Number, default: 0 },
    subtotal: { type: Number, required: true, min: 0 },
    vatRate: { type: Number, default: 0 },
    vatAmount: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    balanceDue: { type: Number, required: true, min: 0 },
    payments: [
      {
        amount: { type: Number, required: true, min: 0.01 },
        method: { type: String, enum: ["Cash", "bKash", "Nagad", "BankTransfer", "Card"], default: "Cash" },
        reference: { type: String, trim: true, default: "" },
        note: { type: String, trim: true, default: "" },
        recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        paidAt: { type: Date, default: Date.now },
      },
    ],

    paymentMethod: {
      type: String,
      enum: ["Cash", "bKash", "Nagad", "BankTransfer", "Card", null],
      default: null,
    },
    paymentReference: { type: String, trim: true, default: "" },
    paidAt: { type: Date, default: null },
    voidReason: { type: String, default: "" },

    labourWarrantyEndAt: { type: Date, default: null },
    partsWarrantyEndAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const Invoice =
  mongoose.models.Invoice || mongoose.model("Invoice", invoiceSchema);
export default Invoice;
