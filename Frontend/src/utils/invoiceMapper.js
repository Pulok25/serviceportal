import { paymentMethodLabel } from "../config/labels.js";
export function formatCurrency(amount, symbol = "৳") {
  const num = Number(amount || 0);
  const safe = Number.isFinite(num) ? num : 0;
  return `${symbol}${safe.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPdfCurrency(amount) {
  const num = Number(amount || 0);
  const safe = Number.isFinite(num) ? num : 0;
  return `BDT ${safe.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatInvoiceDate(value) {
  if (!value) return "N/A";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function humanizeServiceType(serviceType) {
  if (!serviceType) return "";
  return String(serviceType).replace(/_/g, " ");
}

function buildLineItems(invoice, requestObj) {
  const rawItems = Array.isArray(invoice?.items) ? invoice.items : [];
  const items = rawItems.map((item, idx) => {
    const qty = Math.max(1, Number(item.quantity || 1));
    const unitPrice = Math.max(0, Number(item.unitPrice || 0));
    const total =
      item.total !== undefined && item.total !== null
        ? Number(item.total)
        : qty * unitPrice;
    const rawName = item.name || item.description || `Item ${idx + 1}`;
    const rawDetails =
      item.details ||
      (item.name && item.description && item.name !== item.description
        ? item.description
        : "");
    return {
      id: item._id || `item-${idx}`,
      name: rawName,
      description: rawDetails,
      unitPrice,
      quantity: qty,
      total,
    };
  });

  const headTech = Number(invoice?.headTechnicianCharge || 0);
  const labour = Number(invoice?.labourCharge || 0);
  const transport = Number(invoice?.transportationCost || 0);
  const other = Number(invoice?.otherCharges || 0);
  const partsCost = Number(invoice?.partsCost || 0);
  const itemsSum = items.reduce((s, r) => s + r.total, 0);

  if (headTech > 0) {
    items.push({
      id: "charge-head-tech",
      name: "Head Technician Charge",
      description: "Senior engineering diagnosis & supervision",
      unitPrice: headTech,
      quantity: 1,
      total: headTech,
    });
  }

  if (labour > 0) {
    const svc = [requestObj?.category, humanizeServiceType(requestObj?.serviceType)]
      .filter(Boolean)
      .join(" • ");
    items.push({
      id: "charge-labour",
      name: "Technician Labour Charge",
      description: svc || "On-site technical service & testing",
      unitPrice: labour,
      quantity: 1,
      total: labour,
    });
  }

  if (transport > 0) {
    items.push({
      id: "charge-transport",
      name: "Transportation & Logistics",
      description: "Technician & equipment transit",
      unitPrice: transport,
      quantity: 1,
      total: transport,
    });
  }

  // Quote-Declined invoices already store Visit Fee as the sole item AND mirror it in otherCharges.
  const isMirroredVisitFee =
    other > 0 && partsCost === 0 && rawItems.length === 1 && itemsSum === other;

  if (other > 0 && !isMirroredVisitFee) {
    items.push({
      id: "charge-other",
      name: "Other Service Charges",
      description: "Additional service charge",
      unitPrice: other,
      quantity: 1,
      total: other,
    });
  }

  return items;
}

function buildPaymentMethods(invoice, publicInfo) {
  const methods = [];
  const recordedMethods = new Set();

  if (invoice?.paymentMethod) {
    recordedMethods.add(invoice.paymentMethod);
  }
  if (Array.isArray(invoice?.payments)) {
    for (const p of invoice.payments) {
      if (p?.method) recordedMethods.add(p.method);
    }
  }

  if (recordedMethods.size > 0) {
    for (const m of recordedMethods) {
      methods.push(paymentMethodLabel(m));
    }
  } else {
    methods.push("Bank Transfer", "Mobile wallet", "Cash / Card");
  }

  if (invoice?.paymentReference) {
    methods.push(`Ref: ${invoice.paymentReference}`);
  } else if (publicInfo?.paymentNumber) {
    methods.push(`Pay No: ${publicInfo.paymentNumber}`);
  }

  return methods;
}

function buildTermsLines(invoice, publicInfo) {
  const lines = [];
  if (invoice?.status === "Void" && invoice?.voidReason) {
    lines.push(`VOID NOTICE: ${invoice.voidReason}`);
  }
  if (Number(invoice?.visitFeeCredited || 0) > 0) {
    lines.push(
      `Visit fee credit of ${formatCurrency(invoice.visitFeeCredited)} applied against total.`
    );
  }
  if (invoice?.labourWarrantyEndAt) {
    lines.push(
      `Labour warranty valid until ${formatInvoiceDate(invoice.labourWarrantyEndAt)}.`
    );
  }
  if (invoice?.partsWarrantyEndAt) {
    lines.push(
      `Parts warranty valid until ${formatInvoiceDate(invoice.partsWarrantyEndAt)}.`
    );
  }
  if (lines.length === 0) {
    const cancelDays = publicInfo?.companyCancelRefundDays ?? 7;
    lines.push(
      "Installed parts are recorded by serial or batch number.",
      `Payment is due upon invoice issuance. Refunds follow the ${cancelDays}-day policy.`
    );
  } else {
    lines.push("Please quote the invoice number on all payment references.");
  }
  return lines;
}

export function normalizeInvoiceData(invoice = {}, options = {}) {
  const { customer, booking, publicInfo, overrides = {} } = options;

  const customerObj =
    typeof invoice.customerId === "object" && invoice.customerId !== null
      ? invoice.customerId
      : customer || booking?.customerId || {};

  const requestObj =
    typeof invoice.requestId === "object" && invoice.requestId !== null
      ? invoice.requestId
      : booking || {};

  const lineItems = Array.isArray(overrides.lineItems)
    ? overrides.lineItems.map((item, idx) => {
        const qty = Math.max(1, Number(item.quantity || 1));
        const unitPrice = Math.max(0, Number(item.unitPrice || 0));
        return {
          id: item.id || `custom-${idx}`,
          name: item.name || item.description || `Item ${idx + 1}`,
          description: item.description && item.name ? item.description : "",
          unitPrice,
          quantity: qty,
          total: qty * unitPrice,
        };
      })
    : buildLineItems(invoice, requestObj);

  const computedSubtotal = lineItems.reduce((sum, item) => sum + Number(item.total || 0), 0);
  const hasLineOverrides = Array.isArray(overrides.lineItems);
  const subtotal = hasLineOverrides
    ? computedSubtotal
    : invoice.subtotal !== undefined && invoice.subtotal !== null && computedSubtotal === 0
    ? Number(invoice.subtotal)
    : computedSubtotal;

  const discountRate =
    overrides.discountRate !== undefined
      ? Math.max(0, Math.min(100, Number(overrides.discountRate) || 0))
      : Number(invoice.discountRate || 0);

  const rawDiscountAmount =
    overrides.discountAmount !== undefined
      ? Math.max(0, Number(overrides.discountAmount) || 0)
      : invoice.discountAmount !== undefined
      ? Math.max(0, Number(invoice.discountAmount) || 0)
      : discountRate > 0
      ? Math.round(((subtotal * discountRate) / 100) * 100) / 100
      : 0;

  const discountAmount = Math.min(subtotal, rawDiscountAmount);
  const taxableBase = Math.max(0, subtotal - discountAmount);

  const vatRate =
    overrides.vatRate !== undefined
      ? Math.max(0, Math.min(100, Number(overrides.vatRate) || 0))
      : Number(invoice.vatRate || 0);

  const useStoredVat =
    !hasLineOverrides &&
    overrides.vatRate === undefined &&
    overrides.discountAmount === undefined &&
    overrides.discountRate === undefined &&
    discountAmount === 0 &&
    invoice.vatAmount !== undefined &&
    invoice.vatAmount !== null;

  const vatAmount = useStoredVat
    ? Number(invoice.vatAmount)
    : Math.round(((taxableBase * vatRate) / 100) * 100) / 100;

  const useStoredTotal =
    useStoredVat &&
    invoice.totalAmount !== undefined &&
    invoice.totalAmount !== null &&
    subtotal === Number(invoice.subtotal ?? subtotal);

  const totalAmount = useStoredTotal
    ? Number(invoice.totalAmount)
    : Math.max(0, taxableBase + vatAmount);

  const visitFeeCredited = Number(invoice.visitFeeCredited || 0);
  const paidAmount =
    useStoredTotal && invoice.paidAmount !== undefined
      ? Number(invoice.paidAmount)
      : Math.min(totalAmount, Number(invoice.paidAmount ?? visitFeeCredited));
  const balanceDue =
    useStoredTotal && invoice.balanceDue !== undefined
      ? Number(invoice.balanceDue)
      : Math.max(0, totalAmount - paidAmount);

  const host =
    typeof window !== "undefined" && window.location?.host
      ? window.location.host
      : "www.genacfix.com";

  const company = {
    name: overrides.companyName || publicInfo?.operatorName || "GenacFix",
    tagline: overrides.companyTagline || "AC & Generator Engineering Services",
    address: overrides.companyAddress || publicInfo?.coverageArea || "Dhaka Metropolitan Area",
    phone:
      overrides.companyPhone ||
      publicInfo?.whatsappNumber ||
      publicInfo?.paymentNumber ||
      "+880 1700-000000",
    email: overrides.companyEmail || "support@genacfix.com",
    website: overrides.companyWebsite || host,
  };

  const customerInfo = {
    name: overrides.customerName ?? customerObj?.name ?? "Valued Customer",
    address:
      overrides.customerAddress ??
      customerObj?.address ??
      requestObj?.address ??
      "Dhaka, Bangladesh",
    phone: overrides.customerPhone ?? customerObj?.phone ?? "N/A",
    email: overrides.customerEmail ?? customerObj?.email ?? "",
  };

  const rawAccountRef =
    overrides.accountNumber ??
    (requestObj?.requestId ||
      (customerObj?._id ? `ACC-${String(customerObj._id).slice(-6).toUpperCase()}` : null) ||
      (invoice.invoiceType ? String(invoice.invoiceType).toUpperCase() : "GENAC-01"));

  const meta = {
    invoiceNumber: overrides.invoiceNumber || invoice.invoiceNumber || "INV-DRAFT",
    invoiceDate: overrides.invoiceDate || formatInvoiceDate(invoice.createdAt || new Date()),
    accountNumber: rawAccountRef,
    invoiceType: invoice.invoiceType || "service",
    status: invoice.status || "Draft",
    paymentStatus: invoice.paymentStatus || "Unpaid",
    requestRef: requestObj?.requestId || "",
  };

  const paymentMethods =
    Array.isArray(overrides.paymentMethods) && overrides.paymentMethods.length > 0
      ? overrides.paymentMethods
      : buildPaymentMethods(invoice, publicInfo);

  const termsLines =
    Array.isArray(overrides.termsLines) && overrides.termsLines.length > 0
      ? overrides.termsLines
      : buildTermsLines(invoice, publicInfo);

  const signature = {
    name: overrides.signatoryName || "Authorized Signatory",
    title: overrides.signatoryTitle || "General Manager",
  };

  return {
    company,
    customer: customerInfo,
    meta,
    lineItems,
    financials: {
      subtotal,
      discountRate,
      discountAmount,
      vatRate,
      vatAmount,
      totalAmount,
      visitFeeCredited,
      paidAmount,
      balanceDue,
    },
    sidebar: {
      paymentMethods,
      termsLines,
    },
    signature,
  };
}
