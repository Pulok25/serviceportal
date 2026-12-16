import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import Invoice from "../src/models/Invoice.js";
import AuditLog from "../src/models/AuditLog.js";
import Notification from "../src/models/Notification.js";
import { recordPayment } from "../src/controllers/invoiceController.js";
import { calculateInvoicePaymentState } from "../src/services/invoiceService.js";

const originalFindById = Invoice.findById;
const originalFindOneAndUpdate = Invoice.findOneAndUpdate;
const originalAuditCreate = AuditLog.create;
const originalNotificationCreate = Notification.create;

test("Concurrent invoice payments cannot spend the same outstanding balance twice", async () => {
  const invoiceId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const state = {
    _id: invoiceId,
    status: "Issued",
    balanceDue: 1000,
    paidAmount: 0,
    payments: [],
    paymentStatus: "Unpaid",
    requestId: null,
  };

  Invoice.findById = () => ({
    populate: async () => ({ ...state, payments: [...state.payments] }),
  });
  Invoice.findOneAndUpdate = async (filter, update) => {
    if (
      String(filter._id) !== String(state._id) ||
      filter.balanceDue !== state.balanceDue ||
      filter.status !== state.status
    ) {
      return null;
    }

    state.balanceDue += update.$inc.balanceDue;
    state.paidAmount += update.$inc.paidAmount;
    state.payments.push(update.$push.payments);
    Object.assign(state, update.$set);
    return state;
  };
  AuditLog.create = async (doc) => doc;
  Notification.create = async (doc) => doc;

  const submitPayment = () => {
    let response;
    let error;
    return recordPayment(
      {
        params: { id: invoiceId },
        body: { amount: 700, method: "Cash" },
        user: { _id: userId, role: "super_admin" },
        ip: "127.0.0.1",
      },
      { json: (body) => (response = body) },
      (err) => (error = err)
    ).then(() => ({ response, error }));
  };

  try {
    const results = await Promise.all([submitPayment(), submitPayment()]);
    assert.deepEqual(results.map((result) => result.error?.status || 200).sort(), [200, 409]);
    assert.equal(state.paidAmount, 700);
    assert.equal(state.balanceDue, 300);
    assert.equal(state.payments.length, 1);
  } finally {
    Invoice.findById = originalFindById;
    Invoice.findOneAndUpdate = originalFindOneAndUpdate;
    AuditLog.create = originalAuditCreate;
    Notification.create = originalNotificationCreate;
  }
});

test("Visit fee credits are reflected as paid or partial invoice payments", () => {
  assert.deepEqual(calculateInvoicePaymentState(1000, 250), {
    paidAmount: 250,
    balanceDue: 750,
    paymentStatus: "Partial",
  });
  assert.deepEqual(calculateInvoicePaymentState(1000, 1500), {
    paidAmount: 1000,
    balanceDue: 0,
    paymentStatus: "Paid",
  });
  assert.deepEqual(calculateInvoicePaymentState(1000), {
    paidAmount: 0,
    balanceDue: 1000,
    paymentStatus: "Unpaid",
  });
});
