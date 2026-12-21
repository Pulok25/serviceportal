import test from "node:test";
import assert from "node:assert/strict";
import { normalizeInvoiceData } from "../src/utils/invoiceMapper.js";
import { generateInvoicePdfBytes } from "../src/utils/invoicePdf.js";

test("normalizeInvoiceData maps multi-item invoice and charges without duplication", () => {
  const rawInvoice = {
    invoiceNumber: "INV-000042",
    invoiceType: "combined",
    status: "Issued",
    paymentStatus: "Partial",
    createdAt: "2026-12-15T10:00:00.000Z",
    customerId: {
      _id: "675f1a2b3c4d5e6f7a8b9c0d",
      name: "Rahim Industries Ltd.",
      address: "Plot 12, Tejgaon Industrial Area, Dhaka",
      phone: "+880 1711-223344",
      email: "accounts@rahimind.com",
    },
    requestId: {
      requestId: "REQ-000108",
      category: "Generator",
      serviceType: "repair",
    },
    items: [
      { description: "Fuel Filter Cummins OEM", quantity: 2, unitPrice: 1800, total: 3600 },
      { description: "AVR Voltage Regulator", quantity: 1, unitPrice: 6500, total: 6500 },
    ],
    partsCost: 10100,
    headTechnicianCharge: 1000,
    labourCharge: 800,
    transportationCost: 500,
    otherCharges: 0,
    visitFeeCredited: 500,
    subtotal: 12400,
    vatRate: 5,
    vatAmount: 620,
    totalAmount: 13020,
    paidAmount: 500,
    balanceDue: 12520,
  };

  const data = normalizeInvoiceData(rawInvoice, {
    publicInfo: {
      operatorName: "GENAC Fix",
      whatsappNumber: "+880 1800-998877",
      paymentNumber: "01800-998877",
    },
  });

  assert.equal(data.meta.invoiceNumber, "INV-000042");
  assert.equal(data.meta.invoiceDate, "15-12-2026");
  assert.equal(data.meta.accountNumber, "REQ-000108");
  assert.equal(data.customer.name, "Rahim Industries Ltd.");
  assert.equal(data.lineItems.length, 5); // 2 parts + headTech + labour + transport
  assert.equal(
    data.lineItems.reduce((s, r) => s + r.total, 0),
    12400
  );
  assert.equal(data.financials.subtotal, 12400);
  assert.equal(data.financials.vatAmount, 620);
  assert.equal(data.financials.totalAmount, 13020);
  assert.equal(data.financials.balanceDue, 12520);
});

test("normalizeInvoiceData avoids double-counting mirrored Quote-Declined visit fee", () => {
  const rawInvoice = {
    invoiceNumber: "INV-000099",
    invoiceType: "service",
    status: "Paid",
    paymentStatus: "Paid",
    items: [{ description: "Visit Fee (emergency)", quantity: 1, unitPrice: 1000, total: 1000 }],
    partsCost: 0,
    otherCharges: 1000,
    subtotal: 1000,
    vatRate: 0,
    vatAmount: 0,
    totalAmount: 1000,
    paidAmount: 1000,
    balanceDue: 0,
  };

  const data = normalizeInvoiceData(rawInvoice);
  assert.equal(data.lineItems.length, 1);
  assert.equal(data.lineItems[0].total, 1000);
  assert.equal(data.financials.subtotal, 1000);
});

test("normalizeInvoiceData recalculates discount, tax, and grand total when customized", () => {
  const rawInvoice = {
    invoiceNumber: "INV-000100",
    items: [{ description: "AC Compressor Replacement", quantity: 1, unitPrice: 10000, total: 10000 }],
    partsCost: 10000,
    subtotal: 10000,
    vatRate: 0,
    vatAmount: 0,
    totalAmount: 10000,
    paidAmount: 2000,
    balanceDue: 8000,
  };

  const data = normalizeInvoiceData(rawInvoice, {
    overrides: {
      discountRate: 10,
      vatRate: 15,
    },
  });

  assert.equal(data.financials.subtotal, 10000);
  assert.equal(data.financials.discountAmount, 1000);
  assert.equal(data.financials.vatAmount, 1350); // 15% of 9000
  assert.equal(data.financials.totalAmount, 10350);
  assert.equal(data.financials.balanceDue, 8350);
});

test("generateInvoicePdfBytes produces valid single-page and multi-page A4 PDF documents", () => {
  const singlePageData = normalizeInvoiceData({
    invoiceNumber: "INV-000201",
    customerId: { name: "Gillbert Johnson", address: "Street Avenue 10019 Miami, FL", phone: "(+00) 1234 5678" },
    items: [
      { description: "AC Deep Cleaning", quantity: 2, unitPrice: 1500, total: 3000 },
      { description: "Capacitor 45uF", quantity: 1, unitPrice: 650, total: 650 },
    ],
    partsCost: 3650,
    subtotal: 3650,
    vatRate: 5,
    vatAmount: 183,
    totalAmount: 3833,
    paidAmount: 0,
    balanceDue: 3833,
  });

  const singleBytes = generateInvoicePdfBytes(singlePageData);
  const singleText = new TextDecoder().decode(singleBytes);
  assert.ok(singleText.startsWith("%PDF-1.4\n"));
  assert.ok(singleText.endsWith("%%EOF"));
  assert.match(singleText, /\/Count 1\b/);
  assert.match(singleText, /INV-000201/);
  assert.match(singleText, /Gillbert Johnson/);

  const manyItems = Array.from({ length: 32 }, (_, idx) => ({
    description: `Generator Spare Component #${idx + 1} with Extended Technical Specification`,
    quantity: (idx % 3) + 1,
    unitPrice: 1200 + idx * 50,
    total: ((idx % 3) + 1) * (1200 + idx * 50),
  }));
  const manySubtotal = manyItems.reduce((s, i) => s + i.total, 0);

  const multiPageData = normalizeInvoiceData({
    invoiceNumber: "INV-000202",
    customerId: { name: "Dhaka Power Plant", address: "Gazipur Industrial Zone", phone: "+8801700000000" },
    items: manyItems,
    partsCost: manySubtotal,
    subtotal: manySubtotal,
    vatRate: 10,
    vatAmount: Math.round(manySubtotal * 0.1),
    totalAmount: manySubtotal + Math.round(manySubtotal * 0.1),
    paidAmount: 0,
    balanceDue: manySubtotal + Math.round(manySubtotal * 0.1),
  });

  const multiBytes = generateInvoicePdfBytes(multiPageData);
  const multiText = new TextDecoder().decode(multiBytes);
  assert.ok(multiText.startsWith("%PDF-1.4\n"));
  assert.ok(multiText.endsWith("%%EOF"));
  const countMatch = multiText.match(/\/Count (\d+)\b/);
  assert.ok(countMatch && Number(countMatch[1]) >= 2, "Expected multi-page PDF for 32 items");
  assert.match(multiText, /INVOICE: \\\(CONT\.\\\)/);
  assert.match(multiText, /Page 1 of/);
});
