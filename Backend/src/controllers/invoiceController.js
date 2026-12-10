import { z } from "zod";
import Invoice from "../models/Invoice.js";
import ServiceRequest from "../models/ServiceRequest.js";
import Quotation from "../models/Quotation.js";
import PartInstallation from "../models/PartInstallation.js";
import { nextSequence } from "../models/Counter.js";
import { getManagerCategoryFilter } from "../middleware/auth.js";
import { getSystemSettings } from "../services/settingsService.js";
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
      filter.requestId = { $in: scopedRequestIds };
    }
  }
  const invoices = await Invoice.find(filter)
    .populate("requestId", "requestId category serviceType status")
    .sort({ createdAt: -1 });
  res.json({ success: true, invoices });
});

export const createInvoice = asyncHandler(async (req, res) => {
  const { requestId } = z.object({ requestId: z.string() }).parse(req.body);
  const sr = await ServiceRequest.findById(requestId);
  if (!sr) throw new AppError("Service request not found", 404);

  const scope = getManagerCategoryFilter(req.user);
  if (scope && sr.category !== scope) throw new AppError("Forbidden", 403);

  if (!["Completed", "Closed", "Quote Declined"].includes(sr.status)) {
    throw new AppError(
      "Invoice can be created only for Completed, Closed, or Quote Declined requests (BR-10)",
      400
    );
  }

  const settings = await getSystemSettings();
  const vatRate = settings.vatRate ?? 0;

  let items = [];
  let subtotal = 0;
  let visitFeeCredited = 0;

  if (sr.status === "Quote Declined") {
    items = [
      {
        description: `Visit Fee (${sr.bookingType})`,
        quantity: 1,
        unitPrice: sr.visitFeeAmount,
        total: sr.visitFeeAmount,
      },
    ];
    subtotal = sr.visitFeeAmount;
    visitFeeCredited = sr.visitFeeAmount;
  } else {
    const quote = await Quotation.findOne({ requestId: sr._id, status: "accepted" });
    if (!quote) throw new AppError("Accepted quotation not found", 400);

    items = [
      ...quote.items.map((i) => ({
        description: i.name,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        total: i.quantity * i.unitPrice,
      })),
      {
        description: "Labour Charge",
        quantity: 1,
        unitPrice: quote.labourCharge,
        total: quote.labourCharge,
      },
    ];
    subtotal = quote.totalAmount;
    visitFeeCredited = sr.visitFeeAmount;
  }

  const vatAmount = Math.round((subtotal * vatRate) / 100);
  const balanceDue = Math.max(0, subtotal + vatAmount - visitFeeCredited);

  const seq = await nextSequence("invoice");
  const invoiceNumber = `INV-${String(seq).padStart(6, "0")}`;

  const invoice = await Invoice.create({
    invoiceNumber,
    requestId: sr._id,
    customerId: sr.customerId,
    status: "Draft",
    items,
    visitFeeCredited,
    subtotal,
    vatRate,
    vatAmount,
    balanceDue,
  });

  res.status(201).json({ success: true, invoice });
});

export const issueInvoice = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findById(req.params.id).populate("requestId", "category serviceType");
  if (!invoice) throw new AppError("Invoice not found", 404);

  const scope = getManagerCategoryFilter(req.user);
  if (scope && invoice.requestId?.category !== scope) throw new AppError("Forbidden", 403);
  if (invoice.status !== "Draft") throw new AppError("Only Draft invoices can be issued", 400);

  const settings = await getSystemSettings();
  const monthsMap = {
    maintenance: settings.labourWarrantyMonths?.routine ?? 1,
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

  invoice.paymentMethod = data.paymentMethod;
  invoice.paymentReference = data.paymentReference;
  await invoice.save();
  res.json({ success: true, invoice });
});

export const markInvoicePaid = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findById(req.params.id).populate("requestId", "category");
  if (!invoice) throw new AppError("Invoice not found", 404);
  const scope = getManagerCategoryFilter(req.user);
  if (scope && invoice.requestId?.category !== scope) throw new AppError("Forbidden", 403);
  if (invoice.status !== "Issued") throw new AppError("Only Issued invoices can be marked Paid", 400);

  invoice.status = "Paid";
  invoice.paidAt = new Date();
  await invoice.save();
  res.json({ success: true, invoice });
});

export const voidInvoice = asyncHandler(async (req, res) => {
  const { voidReason } = z.object({ voidReason: z.string().trim().min(3) }).parse(req.body);
  const invoice = await Invoice.findById(req.params.id).populate("requestId", "category");
  if (!invoice) throw new AppError("Invoice not found", 404);
  const scope = getManagerCategoryFilter(req.user);
  if (scope && invoice.requestId?.category !== scope) throw new AppError("Forbidden", 403);
  if (invoice.status === "Paid") throw new AppError("Paid invoices cannot be voided (BR-10)", 400);

  invoice.status = "Void";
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
