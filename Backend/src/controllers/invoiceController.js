import { z } from "zod";
import Invoice from "../models/Invoice.js";
import ServiceRequest from "../models/ServiceRequest.js";
import Quotation from "../models/Quotation.js";
import PartInstallation from "../models/PartInstallation.js";
import { nextSequence } from "../models/Counter.js";
import { getManagerCategoryFilter } from "../middleware/auth.js";
import { getSystemSettings } from "../services/settingsService.js";
import { calculateInvoicePaymentState } from "../services/invoiceService.js";
import { notifyUser } from "../services/notificationService.js";
import { recordAudit } from "../services/auditService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";

export const listInvoices = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role === "customer") {
    filter.customerId = req.user._id;
  } else {
    const scope = getManagerCategoryFilter(req.user);
    if (scope) {
      const scopedRequestIds = await ServiceRequest.find({ category: scope }).distinct("_id");
      filter.$or = [{ requestId: { $in: scopedRequestIds } }, { requestId: null }];
    }
  }
  const invoices = await Invoice.find(filter)
    .populate("requestId", "requestId category serviceType status")
    .populate("customerId", "name email phone address")
    .sort({ createdAt: -1 });
  res.json({ success: true, invoices });
});

export const getInvoiceById = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findById(req.params.id)
    .populate("requestId", "requestId category serviceType status")
    .populate("customerId", "name email phone address");
  if (!invoice) throw new AppError("Invoice not found", 404);

  if (req.user.role === "customer" && !invoice.customerId._id.equals(req.user._id)) {
    throw new AppError("Forbidden", 403);
  }
  const scope = getManagerCategoryFilter(req.user);
  if (scope && invoice.requestId && invoice.requestId.category !== scope) {
    throw new AppError("Forbidden", 403);
  }
  res.json({ success: true, invoice });
});

export const createInvoice = asyncHandler(async (req, res) => {
  const bodySchema = z.object({
    requestId: z.string().optional(),
    quotationId: z.string().optional(),
    customerId: z.string().optional(),
    invoiceType: z.enum(["service", "parts", "combined", "amc"]).optional(),
    items: z
      .array(
        z.object({
          description: z.string().trim().min(1),
          quantity: z.number().int().min(1),
          unitPrice: z.number().min(0),
        })
      )
      .optional(),
    headTechnicianCharge: z.number().min(0).optional(),
    labourCharge: z.number().min(0).optional(),
    transportationCost: z.number().min(0).optional(),
    otherCharges: z.number().min(0).optional(),
  });
  const data = bodySchema.parse(req.body);

  const settings = await getSystemSettings();
  const vatRate = settings.vatRate ?? 0;
  const defaultHeadTech = settings.headTechnicianCharge ?? 1000;
  const defaultLabour = settings.labourCharge ?? 800;

  let customerId = data.customerId;
  let sr = null;
  let invoiceType = data.invoiceType || "service";
  let items = [];
  let headTechnicianCharge = 0;
  let labourCharge = 0;
  let partsCost = 0;
  let transportationCost = data.transportationCost || 0;
  let otherCharges = data.otherCharges || 0;
  let visitFeeCredited = 0;

  if (data.requestId) {
    sr = await ServiceRequest.findById(data.requestId);
    if (!sr) throw new AppError("Service request not found", 404);

    const scope = getManagerCategoryFilter(req.user);
    if (scope && sr.category !== scope) throw new AppError("Forbidden", 403);

    if (!["Completed", "Closed", "Quote Declined"].includes(sr.status)) {
      throw new AppError(
        "Invoice can be created only for Completed, Closed, or Quote Declined requests (BR-10)",
        400
      );
    }

    customerId = sr.customerId;
    if (sr.status === "Quote Declined") {
      items = [
        {
          description: `Visit Fee (${sr.bookingType})`,
          quantity: 1,
          unitPrice: sr.visitFeeAmount,
          total: sr.visitFeeAmount,
        },
      ];
      otherCharges = sr.visitFeeAmount;
      visitFeeCredited = sr.visitFeeAmount;
    } else {
      const quote = await Quotation.findOne({ requestId: sr._id, status: "accepted" });
      if (!quote) throw new AppError("Accepted quotation not found", 400);

      items = quote.items.map((i) => ({
        description: i.name,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        total: i.quantity * i.unitPrice,
      }));
      partsCost = items.reduce((s, i) => s + i.total, 0);
      headTechnicianCharge = data.headTechnicianCharge ?? quote.headTechnicianCharge ?? 0;
      labourCharge = data.labourCharge ?? quote.labourCharge ?? 0;
      transportationCost = data.transportationCost ?? quote.transportationCost ?? 0;
      otherCharges = data.otherCharges ?? quote.otherCharges ?? 0;
      visitFeeCredited = sr.visitFeeAmount;
      invoiceType = partsCost > 0 ? "combined" : "service";
    }
  } else {
    if (!customerId) throw new AppError("customerId or requestId is required", 400);
    items = (data.items || []).map((i) => ({
      description: i.description,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      total: i.quantity * i.unitPrice,
    }));
    partsCost = items.reduce((s, i) => s + i.total, 0);
    if (invoiceType === "service" || invoiceType === "combined") {
      headTechnicianCharge = data.headTechnicianCharge ?? defaultHeadTech;
      labourCharge = data.labourCharge ?? defaultLabour;
    } else {
      headTechnicianCharge = data.headTechnicianCharge ?? 0;
      labourCharge = data.labourCharge ?? 0;
    }
  }

  const subtotal =
    partsCost + headTechnicianCharge + labourCharge + transportationCost + otherCharges;
  const vatAmount = Math.round((subtotal * vatRate) / 100);
  const totalAmount = subtotal + vatAmount;
  const paymentState = calculateInvoicePaymentState(totalAmount, visitFeeCredited);

  const seq = await nextSequence("invoice");
  const invoiceNumber = `INV-${String(seq).padStart(6, "0")}`;

  const invoice = await Invoice.create({
    invoiceNumber,
    invoiceType,
    requestId: sr?._id || null,
    quotationId: data.quotationId || null,
    customerId,
    status: "Draft",
    paymentStatus: paymentState.paymentStatus,
    items,
    headTechnicianCharge,
    labourCharge,
    partsCost,
    transportationCost,
    otherCharges,
    chargeRatesSnapshot: {
      headTechnicianCharge: defaultHeadTech,
      labourCharge: defaultLabour,
    },
    visitFeeCredited,
    subtotal,
    vatRate,
    vatAmount,
    totalAmount,
    paidAmount: paymentState.paidAmount,
    balanceDue: paymentState.balanceDue,
  });

  await notifyUser({
    userId: customerId,
    type: "INVOICE_GENERATED",
    title: `Invoice ${invoiceNumber} Created`,
    message: `A new invoice (${invoiceNumber}) for ৳${totalAmount} has been generated.`,
    relatedRequestId: sr?._id || null,
    relatedEntityType: "Invoice",
    relatedEntityId: invoice._id,
  });

  res.status(201).json({ success: true, invoice });
});

export const issueInvoice = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findById(req.params.id).populate("requestId", "category serviceType");
  if (!invoice) throw new AppError("Invoice not found", 404);

  const scope = getManagerCategoryFilter(req.user);
  if (scope && invoice.requestId?.category && invoice.requestId.category !== scope) {
    throw new AppError("Forbidden", 403);
  }
  if (invoice.status !== "Draft") throw new AppError("Only Draft invoices can be issued", 400);

  const settings = await getSystemSettings();
  const monthsMap = {
    maintenance: settings.labourWarrantyMonths?.routine ?? 1,
    monthly_maintenance: settings.labourWarrantyMonths?.routine ?? 1,
    yearly_maintenance: settings.labourWarrantyMonths?.routine ?? 1,
    repair: settings.labourWarrantyMonths?.repair ?? 3,
    installation: settings.labourWarrantyMonths?.installation ?? 6,
  };
  const labourMonths = monthsMap[invoice.requestId?.serviceType] || 0;
  const now = new Date();
  if (labourMonths > 0) {
    const end = new Date(now);
    end.setMonth(end.getMonth() + labourMonths);
    invoice.labourWarrantyEndAt = end;
  }

  const hasInstalledParts = invoice.requestId?._id
    ? await PartInstallation.exists({ requestId: invoice.requestId._id })
    : null;
  if (hasInstalledParts) {
    const partsMonths = settings.partsWarrantyMonths ?? 6;
    const partsEnd = new Date(now);
    partsEnd.setMonth(partsEnd.getMonth() + partsMonths);
    invoice.partsWarrantyEndAt = partsEnd;
  }

  invoice.status = "Issued";
  await invoice.save();

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: "INVOICE_ISSUED",
    entityType: "Invoice",
    entityId: invoice.invoiceNumber,
    ip: req.ip || "",
  });

  res.json({ success: true, invoice });
});

export const recordPayment = asyncHandler(async (req, res) => {
  const data = z
    .object({
      amount: z.number().positive(),
      method: z.enum(["Cash", "bKash", "Nagad", "BankTransfer", "Card"]).default("Cash"),
      reference: z.string().trim().max(120).optional(),
      note: z.string().trim().max(300).optional(),
    })
    .parse(req.body);

  const invoice = await Invoice.findById(req.params.id).populate("requestId", "category");
  if (!invoice) throw new AppError("Invoice not found", 404);

  const scope = getManagerCategoryFilter(req.user);
  if (scope && invoice.requestId?.category && invoice.requestId.category !== scope) {
    throw new AppError("Forbidden", 403);
  }
  if (invoice.status === "Void") throw new AppError("Cannot record payment for a Void invoice", 400);
  if (data.amount > invoice.balanceDue) {
    throw new AppError(`Payment exceeds balance due (৳${invoice.balanceDue})`, 400);
  }

  const paidAt = new Date();
  const balanceDue = invoice.balanceDue - data.amount;
  const paymentStatus = balanceDue === 0 ? "Paid" : "Partial";
  const nextStatus =
    balanceDue === 0 ? "Paid" : invoice.status === "Draft" ? "Issued" : invoice.status;
  const updatedInvoice = await Invoice.findOneAndUpdate(
    { _id: invoice._id, status: invoice.status, balanceDue: invoice.balanceDue },
    {
      $push: {
        payments: {
          amount: data.amount,
          method: data.method,
          reference: data.reference || "",
          note: data.note || "",
          recordedBy: req.user._id,
          paidAt,
        },
      },
      $inc: { paidAmount: data.amount, balanceDue: -data.amount },
      $set: {
        paymentMethod: data.method,
        ...(data.reference ? { paymentReference: data.reference } : {}),
        paymentStatus,
        status: nextStatus,
        ...(balanceDue === 0 ? { paidAt } : {}),
      },
    },
    { new: true }
  );
  if (!updatedInvoice) {
    throw new AppError("Invoice changed while recording payment; please retry", 409);
  }

  invoice.payments.push({
    amount: data.amount,
    method: data.method,
    reference: data.reference || "",
    note: data.note || "",
    recordedBy: req.user._id,
    paidAt,
  });
  invoice.paidAmount = updatedInvoice.paidAmount;
  invoice.balanceDue = updatedInvoice.balanceDue;
  invoice.paymentMethod = data.method;
  if (data.reference) invoice.paymentReference = data.reference;
  invoice.paymentStatus = paymentStatus;
  invoice.status = nextStatus;
  if (balanceDue === 0) invoice.paidAt = paidAt;

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: "INVOICE_PAYMENT_RECORDED",
    entityType: "Invoice",
    entityId: invoice.invoiceNumber,
    newValues: { amount: data.amount, method: data.method, balanceDue: invoice.balanceDue },
    ip: req.ip || "",
  });

  res.json({ success: true, invoice });
});

export const submitFinalPayment = asyncHandler(async (req, res) => {
  const data = z
    .object({
      paymentMethod: z.enum(["bKash", "Nagad", "BankTransfer"]),
      paymentReference: z.string().trim().min(4),
    })
    .parse(req.body);

  const invoice = await Invoice.findOne({ _id: req.params.id, customerId: req.user._id });
  if (!invoice) throw new AppError("Invoice not found", 404);
  if (invoice.status !== "Issued") throw new AppError("Only Issued invoices can be paid", 400);

  const updatedInvoice = await Invoice.findOneAndUpdate(
    {
      _id: invoice._id,
      customerId: req.user._id,
      status: "Issued",
      balanceDue: invoice.balanceDue,
    },
    {
      $set: {
        paymentMethod: data.paymentMethod,
        paymentReference: data.paymentReference,
      },
    },
    { new: true }
  );
  if (!updatedInvoice) {
    throw new AppError("Invoice changed while submitting payment; please retry", 409);
  }
  invoice.paymentMethod = data.paymentMethod;
  invoice.paymentReference = data.paymentReference;
  res.json({ success: true, invoice });
});

export const markInvoicePaid = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findById(req.params.id).populate("requestId", "category");
  if (!invoice) throw new AppError("Invoice not found", 404);
  const scope = getManagerCategoryFilter(req.user);
  if (scope && invoice.requestId?.category && invoice.requestId.category !== scope) {
    throw new AppError("Forbidden", 403);
  }
  if (invoice.status !== "Issued") throw new AppError("Only Issued invoices can be marked Paid", 400);

  const paidAt = new Date();
  const updatedInvoice = await Invoice.findOneAndUpdate(
    { _id: invoice._id, status: "Issued", balanceDue: invoice.balanceDue },
    {
      $inc: { paidAmount: invoice.balanceDue },
      $set: { balanceDue: 0, paymentStatus: "Paid", status: "Paid", paidAt },
    },
    { new: true }
  );
  if (!updatedInvoice) {
    throw new AppError("Invoice changed while marking it paid; please retry", 409);
  }
  invoice.paidAmount = updatedInvoice.paidAmount;
  invoice.balanceDue = updatedInvoice.balanceDue;
  invoice.paymentStatus = updatedInvoice.paymentStatus;
  invoice.status = updatedInvoice.status;
  invoice.paidAt = paidAt;
  res.json({ success: true, invoice });
});

export const voidInvoice = asyncHandler(async (req, res) => {
  const { voidReason } = z.object({ voidReason: z.string().trim().min(3) }).parse(req.body);
  const invoice = await Invoice.findById(req.params.id).populate("requestId", "category");
  if (!invoice) throw new AppError("Invoice not found", 404);
  const scope = getManagerCategoryFilter(req.user);
  if (scope && invoice.requestId?.category && invoice.requestId.category !== scope) {
    throw new AppError("Forbidden", 403);
  }
  if (invoice.status === "Paid") throw new AppError("Paid invoices cannot be voided (BR-10)", 400);

  invoice.status = "Void";
  invoice.paymentStatus = "Void";
  invoice.voidReason = voidReason;
  await invoice.save();

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: "INVOICE_VOIDED",
    entityType: "Invoice",
    entityId: invoice.invoiceNumber,
    newValues: { voidReason },
    ip: req.ip || "",
  });

  res.json({ success: true, invoice });
});
