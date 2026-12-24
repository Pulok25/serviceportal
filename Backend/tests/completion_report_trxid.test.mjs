import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import CompletionReport from "../src/models/CompletionReport.js";

const base = () => ({
  requestId: new mongoose.Types.ObjectId(),
  technicianId: new mongoose.Types.ObjectId(),
});

// Regression: an empty paymentTrxId made every report without a payment collide in the
// unique index ("Duplicate value for paymentTrxId") when submitting the after-service report.
test("a report without a payment TrxID stores no paymentTrxId value", () => {
  const doc = new CompletionReport(base());
  assert.equal(doc.paymentTrxId, undefined);
  assert.equal(doc.toObject().paymentTrxId, undefined);
});

test("an empty or blank TrxID is treated as no value", () => {
  const doc = new CompletionReport({ ...base(), paymentTrxId: "   " });
  assert.equal(doc.paymentTrxId, undefined);
});

test("a real TrxID is kept and trimmed", () => {
  const doc = new CompletionReport({ ...base(), paymentTrxId: " TRX123 " });
  assert.equal(doc.paymentTrxId, "TRX123");
});

test("the TrxID index stays unique and sparse", () => {
  const idx = CompletionReport.schema.indexes().find(([fields]) => fields.paymentTrxId);
  assert.ok(idx, "paymentTrxId index exists");
  assert.equal(idx[1].unique, true);
  assert.equal(idx[1].sparse, true);
});
