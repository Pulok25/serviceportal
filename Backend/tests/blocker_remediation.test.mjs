import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.JWT_SECRET = "test-jwt-secret-for-blocker-suite";
process.env.NODE_ENV = "test";

import apiRouter from "../src/router/index.js";
import { errorHandler } from "../src/utils/errors.js";
import User from "../src/models/User.js";
import Session from "../src/models/Session.js";
import AuditLog from "../src/models/AuditLog.js";
import Notification from "../src/models/Notification.js";
import ServiceRequest from "../src/models/ServiceRequest.js";
import CompletionReport from "../src/models/CompletionReport.js";
import JobAttachment from "../src/models/JobAttachment.js";
import {
  backfillServiceRequestQuotas,
  reconcileServiceRequestQuota,
  backfillCompletionReportApprovalStatus,
} from "../src/services/migrationService.js";
import {
  MAX_ATTACHMENTS_PER_JOB,
  MAX_ATTACHMENT_BYTES_PER_JOB,
} from "../src/services/storageService.js";

let server;
let baseUrl;

const USERS = {
  ac_manager: {
    _id: new mongoose.Types.ObjectId("710000000000000000000001"),
    name: "AC Manager",
    email: "ac@genacfix.test",
    role: "ac_manager",
    categoryScope: "AC",
    isActive: true,
    tokenVersion: 0,
  },
  technician: {
    _id: new mongoose.Types.ObjectId("710000000000000000000002"),
    name: "Tech One",
    email: "tech@genacfix.test",
    role: "technician",
    isActive: true,
    tokenVersion: 0,
  },
};

const SR_ID = new mongoose.Types.ObjectId("720000000000000000000001");
const REPORT_ID = new mongoose.Types.ObjectId("730000000000000000000001");

let srState;
let reportState;
let attachmentsStore;
let auditRecords;
let throwOnFindOneAndDelete = false;
let throwOnQuotaUpdate = false;

function resetState() {
  srState = {
    _id: SR_ID,
    requestId: "REQ-2026-9001",
    assignedTechnicianId: USERS.technician._id,
    category: "AC",
    status: "Completed",
    attachmentCount: 0,
    attachmentTotalBytes: 0,
    attachmentQuotaInitialized: true,
    beforeInspectionNotes: "",
    finalCondition: "",
    save: async () => srState,
  };

  reportState = {
    _id: REPORT_ID,
    requestId: SR_ID,
    technicianId: USERS.technician._id,
    assignedLabourUnits: 1,
    servicingChargeAtSubmission: 2000,
    fixedLabourPayment: 800,
    servicingCommission: 900,
    totalEarnings: 1700,
    approvalStatus: "pending",
    commissionRecorded: false,
    adminApproved: false,
    approvedBy: null,
    approvedAt: null,
    approvedReason: "",
    paymentRecorded: false,
    paymentTrxId: "",
  };

  attachmentsStore = [];
  auditRecords = [];
  throwOnFindOneAndDelete = false;
  throwOnQuotaUpdate = false;
}

function makeCookie(roleKey) {
  const user = USERS[roleKey];
  const token = jwt.sign(
    { sub: user._id.toString(), jti: `jti-${roleKey}`, tv: 0, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
  return `genacfix_token=${token}`;
}

async function apiJson(path, { method = "GET", body, role = "ac_manager" } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Cookie: makeCookie(role),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function uploadPng(filename = "shot.png") {
  const form = new FormData();
  form.append("stage", "before_inspection");
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  form.append("files", new Blob([pngBytes], { type: "image/png" }), filename);
  const res = await fetch(`${baseUrl}/api/bookings/${SR_ID}/attachments`, {
    method: "POST",
    headers: { Cookie: makeCookie("technician") },
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function matchesCompletionFilter(doc, filter) {
  if (String(filter.requestId) !== String(doc.requestId)) return false;
  if (filter.paymentRecorded !== undefined && doc.paymentRecorded !== filter.paymentRecorded) {
    return false;
  }
  if (filter.$or) {
    return filter.$or.some((branch) => {
      if (branch.approvalStatus === "pending") return doc.approvalStatus === "pending";
      if (branch.approvalStatus === "approved") {
        return doc.approvalStatus === "approved" && doc.adminApproved === true;
      }
      if (branch.approvalStatus?.$exists === false) {
        if (doc.approvalStatus !== undefined) return false;
        if (branch.commissionRecorded !== undefined && doc.commissionRecorded !== branch.commissionRecorded) {
          return false;
        }
        if (branch.adminApproved !== undefined && doc.adminApproved !== branch.adminApproved) {
          return false;
        }
        if (branch.approvedAt !== undefined && doc.approvedAt !== branch.approvedAt) {
          return false;
        }
        if (branch.approvedReason?.$in && !branch.approvedReason.$in.includes(doc.approvedReason)) {
          return false;
        }
        return true;
      }
      return false;
    });
  }
  return true;
}

before(async () => {
  Session.findOne = async () => ({ _id: "sess-b", userId: USERS.ac_manager._id });
  User.findById = async (id) =>
    Object.values(USERS).find((u) => u._id.toString() === String(id)) || null;
  Notification.create = async (doc) => doc;
  AuditLog.create = async (doc) => {
    auditRecords.push(doc);
    return doc;
  };

  ServiceRequest.findById = async (id) =>
    String(id) === String(SR_ID) ? srState : null;

  ServiceRequest.findOneAndUpdate = async (filter, update) => {
    if (String(filter._id) !== String(SR_ID)) return null;
    if (
      filter.attachmentQuotaInitialized?.$ne === true &&
      srState.attachmentQuotaInitialized === true
    ) {
      return null;
    }
    if (
      filter.attachmentQuotaInitialized === true &&
      srState.attachmentQuotaInitialized !== true
    ) {
      return null;
    }
    if (
      filter.attachmentCount?.$lte !== undefined &&
      (srState.attachmentCount === undefined ||
        srState.attachmentCount > filter.attachmentCount.$lte)
    ) {
      return null;
    }
    if (
      filter.attachmentTotalBytes?.$lte !== undefined &&
      (srState.attachmentTotalBytes === undefined ||
        srState.attachmentTotalBytes > filter.attachmentTotalBytes.$lte)
    ) {
      return null;
    }
    if (update.$set) Object.assign(srState, update.$set);
    if (update.$inc) {
      srState.attachmentCount += update.$inc.attachmentCount || 0;
      srState.attachmentTotalBytes += update.$inc.attachmentTotalBytes || 0;
    }
    return srState;
  };

  ServiceRequest.updateOne = async (filter, update) => {
    if (throwOnQuotaUpdate) throw new Error("Simulated quota update DB failure");
    if (String(filter._id) !== String(SR_ID)) return { modifiedCount: 0 };
    if (update.$set) Object.assign(srState, update.$set);
    if (update.$inc) {
      srState.attachmentCount += update.$inc.attachmentCount || 0;
      srState.attachmentTotalBytes += update.$inc.attachmentTotalBytes || 0;
    }
    return { modifiedCount: 1 };
  };

  CompletionReport.findOne = async (filter) =>
    String(filter.requestId) === String(SR_ID) ? reportState : null;

  CompletionReport.findOneAndUpdate = async (filter, update) => {
    if (!matchesCompletionFilter(reportState, filter)) return null;
    Object.assign(reportState, update.$set);
    return reportState;
  };

  JobAttachment.aggregate = async () => {
    if (attachmentsStore.length === 0) return [];
    const totalBytes = attachmentsStore.reduce((s, a) => s + a.sizeBytes, 0);
    return [{ _id: SR_ID, count: attachmentsStore.length, totalBytes }];
  };

  JobAttachment.create = async (doc) => {
    const created = {
      ...doc,
      _id: new mongoose.Types.ObjectId(),
      deleteOne: async () => {
        attachmentsStore = attachmentsStore.filter(
          (a) => String(a._id) !== String(created._id)
        );
      },
    };
    attachmentsStore.push(created);
    return created;
  };

  JobAttachment.findOneAndDelete = async (filter) => {
    if (throwOnFindOneAndDelete) throw new Error("Simulated DB delete failure");
    const idx = attachmentsStore.findIndex(
      (a) =>
        String(a._id) === String(filter._id) &&
        String(a.requestId) === String(filter.requestId)
    );
    if (idx === -1) return null;
    const [removed] = attachmentsStore.splice(idx, 1);
    return removed;
  };

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use("/api", apiRouter);
  app.use(errorHandler);

  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

beforeEach(() => {
  resetState();
});

test("Blocker 1 - Concurrent approval vs rejection permits exactly one terminal decision", async () => {
  const [appRes, rejRes] = await Promise.all([
    apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
      method: "POST",
      body: { approved: true },
    }),
    apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
      method: "POST",
      body: { approved: false, reason: "Dispute" },
    }),
  ]);

  assert.deepEqual([appRes.status, rejRes.status].sort(), [200, 409]);
  assert.ok(["approved", "rejected"].includes(reportState.approvalStatus));
  assert.equal(auditRecords.length, 1);
});

test("Blocker 1 - Repeated rejection, approval after rejection, rejection after approval return 409; rejected report cannot be paid", async () => {
  // Reject first
  const rej1 = await apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
    method: "POST",
    body: { approved: false, reason: "Incorrect charge" },
  });
  assert.equal(rej1.status, 200);
  assert.equal(reportState.approvalStatus, "rejected");

  // Repeated rejection -> 409
  const rej2 = await apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
    method: "POST",
    body: { approved: false, reason: "Retry" },
  });
  assert.equal(rej2.status, 409);

  // Approval after rejection -> 409
  const appAfterRej = await apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
    method: "POST",
    body: { approved: true },
  });
  assert.equal(appAfterRej.status, 409);

  // Payment against rejected report -> 400
  const payRej = await apiJson(`/api/bookings/${SR_ID}/record-payment`, {
    method: "POST",
    body: { paymentMethod: "bKash", trxId: "TRX-REJECTED-1" },
  });
  assert.equal(payRej.status, 400);
  assert.match(payRej.data.message, /rejected/i);

  // Reset to pending, approve, then rejection after approval -> 409
  resetState();
  const app1 = await apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
    method: "POST",
    body: { approved: true },
  });
  assert.equal(app1.status, 200);
  const rejAfterApp = await apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
    method: "POST",
    body: { approved: false, reason: "Too late" },
  });
  assert.equal(rejAfterApp.status, 409);
});

test("Blocker 1 - Legacy CompletionReport compatibility and idempotent backfill", async () => {
  // Legacy pending report (no approvalStatus field) can be approved and paid
  delete reportState.approvalStatus;
  const appLegacy = await apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
    method: "POST",
    body: { approved: true },
  });
  assert.equal(appLegacy.status, 200);
  assert.equal(reportState.approvalStatus, "approved");

  // Legacy approved report (no approvalStatus field) can be paid
  delete reportState.approvalStatus;
  const payLegacy = await apiJson(`/api/bookings/${SR_ID}/record-payment`, {
    method: "POST",
    body: { paymentMethod: "bKash", trxId: "TRX-LEGACY-1" },
  });
  assert.equal(payLegacy.status, 200);

  // Backfill utility: distinguishes approved, audit-rejected, pending, and ambiguous without guessing
  const legacyDocs = [
    { _id: "r1", requestId: "sr1", paymentRecorded: true, adminApproved: true, commissionRecorded: true },
    { _id: "r2", requestId: "sr2", paymentRecorded: false, adminApproved: false, commissionRecorded: false, approvedReason: "Rejected" },
    { _id: "r3", requestId: "sr3", paymentRecorded: false, adminApproved: false, commissionRecorded: false, approvedReason: "" },
    { _id: "r4", requestId: "sr4", paymentRecorded: false, adminApproved: false, commissionRecorded: false, approvedReason: "Manual note without audit" },
  ];
  const MockCR = {
    find: () => ({ lean: async () => legacyDocs }),
    updateOne: async (filter, update) => {
      const doc = legacyDocs.find((d) => d._id === filter._id && d.approvalStatus === undefined);
      if (!doc) return { modifiedCount: 0 };
      doc.approvalStatus = update.$set.approvalStatus;
      return { modifiedCount: 1 };
    },
  };
  const MockAudit = {
    findOne: ({ entityId }) => ({
      sort: () => ({
        lean: async () => (entityId === "r2" ? { action: "EARNINGS_REJECTED" } : null),
      }),
    }),
  };

  const sum1 = await backfillCompletionReportApprovalStatus({
    CompletionReportModel: MockCR,
    AuditLogModel: MockAudit,
  });
  assert.equal(sum1.approved, 1);
  assert.equal(sum1.rejected, 1);
  assert.equal(sum1.pending, 1);
  assert.equal(sum1.ambiguousReports.length, 1);
  assert.equal(sum1.ambiguousReports[0].reportId, "r4");

  // Second run is idempotent (r1-r3 already backfilled)
  legacyDocs.splice(0, 3); // simulate $exists: false filtering out r1-r3
  const sum2 = await backfillCompletionReportApprovalStatus({
    CompletionReportModel: MockCR,
    AuditLogModel: MockAudit,
  });
  assert.equal(sum2.approved, 0);
  assert.equal(sum2.rejected, 0);
  assert.equal(sum2.pending, 0);
});

test("Blocker 2 - Legacy ServiceRequest quota initialization (no attachments & with existing attachments) and idempotent backfill", async () => {
  srState.status = "In Progress";
  delete srState.attachmentCount;
  delete srState.attachmentTotalBytes;
  delete srState.attachmentQuotaInitialized;

  // Legacy job with 0 existing attachments
  const up1 = await uploadPng("legacy-first.png");
  assert.equal(up1.status, 201);
  assert.equal(srState.attachmentQuotaInitialized, true);
  assert.equal(srState.attachmentCount, 1);
  assert.equal(srState.attachmentTotalBytes, 9);

  // Legacy job with existing JobAttachment records (must not undercount)
  resetState();
  srState.status = "In Progress";
  delete srState.attachmentCount;
  delete srState.attachmentTotalBytes;
  delete srState.attachmentQuotaInitialized;
  attachmentsStore.push({ _id: new mongoose.Types.ObjectId(), requestId: SR_ID, sizeBytes: 500 });
  attachmentsStore.push({ _id: new mongoose.Types.ObjectId(), requestId: SR_ID, sizeBytes: 700 });

  // Concurrent uploads during initialization
  const [c1, c2] = await Promise.all([uploadPng("c1.png"), uploadPng("c2.png")]);
  assert.equal(c1.status, 201);
  assert.equal(c2.status, 201);
  assert.equal(srState.attachmentCount, 4);
  assert.equal(srState.attachmentTotalBytes, 500 + 700 + 9 + 9);

  // Limits enforced after backfill
  srState.attachmentCount = MAX_ATTACHMENTS_PER_JOB;
  const overCount = await uploadPng("over.png");
  assert.equal(overCount.status, 400);

  srState.attachmentCount = 1;
  srState.attachmentTotalBytes = MAX_ATTACHMENT_BYTES_PER_JOB - 2;
  const overBytes = await uploadPng("over-bytes.png");
  assert.equal(overBytes.status, 400);

  // Idempotent bulk backfill utility
  const legacySRs = [{ _id: SR_ID, attachmentQuotaInitialized: false }];
  const MockSR = {
    find: () => ({
      select: () => ({
        lean: async () => legacySRs.filter((d) => d.attachmentQuotaInitialized !== true),
      }),
    }),
    updateOne: async (filter, update) => {
      const doc = legacySRs.find(
        (d) => String(d._id) === String(filter._id) && d.attachmentQuotaInitialized !== true
      );
      if (!doc) return { modifiedCount: 0 };
      Object.assign(doc, update.$set);
      return { modifiedCount: 1 };
    },
  };
  const b1 = await backfillServiceRequestQuotas({
    ServiceRequestModel: MockSR,
    JobAttachmentModel: JobAttachment,
  });
  assert.equal(b1.scanned, 1);
  assert.equal(b1.initialized, 1);
  assert.equal(legacySRs[0].attachmentCount, attachmentsStore.length);

  const b2 = await backfillServiceRequestQuotas({
    ServiceRequestModel: MockSR,
    JobAttachmentModel: JobAttachment,
  });
  assert.equal(b2.scanned, 0);
  assert.equal(b2.initialized, 0);
});

test("Blocker 3 - Delete failure consistency (DB fail, quota fail still deletes object, concurrent delete, reconcile)", async () => {
  srState.status = "In Progress";
  const up = await uploadPng("to-delete.png");
  assert.equal(up.status, 201);
  const attId = up.data.attachments[0].id;

  // 1. DB deletion failure -> 500, quota unchanged
  throwOnFindOneAndDelete = true;
  const dbFail = await apiJson(`/api/bookings/${SR_ID}/attachments/${attId}`, {
    method: "DELETE",
    role: "technician",
  });
  assert.equal(dbFail.status, 500);
  assert.equal(srState.attachmentCount, 1);
  throwOnFindOneAndDelete = false;

  // 2. Quota decrement failure -> logs error, still deletes object (objectDeleted: true), returns 200
  throwOnQuotaUpdate = true;
  const origErr = console.error;
  const logs = [];
  console.error = (m) => logs.push(m);
  try {
    const quotaFail = await apiJson(`/api/bookings/${SR_ID}/attachments/${attId}`, {
      method: "DELETE",
      role: "technician",
    });
    assert.equal(quotaFail.status, 200);
    assert.equal(quotaFail.data.quotaAdjusted, false);
    assert.equal(quotaFail.data.objectDeleted, true);
    assert.ok(logs.some((l) => String(l).includes("ATTACHMENT_QUOTA_DECREMENT_FAILED")));
  } finally {
    console.error = origErr;
    throwOnQuotaUpdate = false;
  }

  // Reconcile restores exact counters from JobAttachment
  const rec = await reconcileServiceRequestQuota(SR_ID);
  assert.equal(rec.count, 0);
  assert.equal(srState.attachmentCount, 0);
  assert.equal(srState.attachmentTotalBytes, 0);

  // 3. Concurrent deletion of the same attachment -> [200, 404], decremented once
  const up2 = await uploadPng("concurrent-del.png");
  const attId2 = up2.data.attachments[0].id;
  const [d1, d2] = await Promise.all([
    apiJson(`/api/bookings/${SR_ID}/attachments/${attId2}`, {
      method: "DELETE",
      role: "technician",
    }),
    apiJson(`/api/bookings/${SR_ID}/attachments/${attId2}`, {
      method: "DELETE",
      role: "technician",
    }),
  ]);
  assert.deepEqual([d1.status, d2.status].sort(), [200, 404]);
  assert.equal(srState.attachmentCount, 0);
  assert.equal(srState.attachmentTotalBytes, 0);
});
