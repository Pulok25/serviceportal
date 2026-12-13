import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.JWT_SECRET = "test-jwt-secret-for-concurrency-suite";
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
  MAX_ATTACHMENTS_PER_JOB,
  MAX_ATTACHMENT_BYTES_PER_JOB,
} from "../src/services/storageService.js";

let server;
let baseUrl;
let activeRole = "ac_manager";

const USERS = {
  super_admin: {
    _id: new mongoose.Types.ObjectId("660000000000000000000001"),
    name: "Super Admin",
    email: "super@genacfix.test",
    role: "super_admin",
    isActive: true,
    tokenVersion: 0,
  },
  ac_manager: {
    _id: new mongoose.Types.ObjectId("660000000000000000000002"),
    name: "AC Manager",
    email: "ac@genacfix.test",
    role: "ac_manager",
    categoryScope: "AC",
    isActive: true,
    tokenVersion: 0,
  },
  owner: {
    _id: new mongoose.Types.ObjectId("660000000000000000000003"),
    name: "Owner",
    email: "owner@genacfix.test",
    role: "owner",
    isActive: true,
    tokenVersion: 0,
  },
  technician: {
    _id: new mongoose.Types.ObjectId("660000000000000000000004"),
    name: "Tech One",
    email: "tech@genacfix.test",
    role: "technician",
    isActive: true,
    tokenVersion: 0,
  },
  customer: {
    _id: new mongoose.Types.ObjectId("660000000000000000000005"),
    name: "Customer",
    email: "cust@genacfix.test",
    role: "customer",
    isActive: true,
    tokenVersion: 0,
  },
};

const SR_ID = new mongoose.Types.ObjectId("670000000000000000000001");
const REPORT_ID = new mongoose.Types.ObjectId("680000000000000000000001");

let srState;
let reportState;
let auditRecords;
let attachmentsStore;
let failAuditNext = false;
let failAttachmentCreateOnIndex = -1;

function resetState() {
  srState = {
    _id: SR_ID,
    requestId: "REQ-2026-0001",
    customerId: USERS.customer._id,
    assignedTechnicianId: USERS.technician._id,
    category: "AC",
    status: "Completed",
    attachmentCount: 0,
    attachmentTotalBytes: 0,
    attachmentQuotaInitialized: true,
    beforeInspectionNotes: "",
    finalCondition: "",
    totalTechnicianEarnings: 0,
    labourUnits: 2,
    servicingCharge: 2000,
    save: async () => srState,
  };

  reportState = {
    _id: REPORT_ID,
    requestId: SR_ID,
    technicianId: USERS.technician._id,
    assignedLabourUnits: 2,
    servicingChargeAtSubmission: 2000,
    fixedLabourPayment: 1600,
    servicingCommission: 900,
    totalEarnings: 2500,
    approvalStatus: "pending",
    commissionRecorded: false,
    adminApproved: false,
    approvedBy: null,
    approvedAt: null,
    approvedReason: "",
    paymentRecorded: false,
    paymentTrxId: "",
    paymentMethod: "",
  };

  auditRecords = [];
  attachmentsStore = [];
  failAuditNext = false;
  failAttachmentCreateOnIndex = -1;
}

function makeCookie(roleKey = activeRole) {
  const user = USERS[roleKey];
  const token = jwt.sign(
    { sub: user._id.toString(), jti: `jti-${roleKey}`, tv: 0, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
  return `genacfix_token=${token}`;
}

async function apiJson(path, { method = "GET", body, role = activeRole } = {}) {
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

before(async () => {
  Session.findOne = async () => ({ _id: "sess-1", userId: USERS[activeRole]._id });
  User.findById = async (id) =>
    Object.values(USERS).find((u) => u._id.toString() === String(id)) || null;
  Notification.create = async (doc) => doc;
  AuditLog.create = async (doc) => {
    if (failAuditNext) {
      failAuditNext = false;
      throw new Error("Simulated audit DB failure");
    }
    auditRecords.push(doc);
    return doc;
  };

  ServiceRequest.findById = async (id) =>
    String(id) === String(SR_ID) ? srState : null;

  // Atomic conditional quota reservation & release simulation
  ServiceRequest.findOneAndUpdate = async (filter, update) => {
    if (String(filter._id) !== String(SR_ID)) return null;
    if (
      filter.assignedTechnicianId &&
      String(filter.assignedTechnicianId) !== String(srState.assignedTechnicianId)
    ) {
      return null;
    }
    if (filter.status?.$in && !filter.status.$in.includes(srState.status)) return null;
    if (
      filter.attachmentQuotaInitialized !== undefined &&
      srState.attachmentQuotaInitialized !== filter.attachmentQuotaInitialized
    ) {
      return null;
    }
    if (
      filter.attachmentCount?.$lte !== undefined &&
      srState.attachmentCount > filter.attachmentCount.$lte
    ) {
      return null;
    }
    if (
      filter.attachmentTotalBytes?.$lte !== undefined &&
      srState.attachmentTotalBytes > filter.attachmentTotalBytes.$lte
    ) {
      return null;
    }
    if (update.$inc) {
      srState.attachmentCount += update.$inc.attachmentCount || 0;
      srState.attachmentTotalBytes += update.$inc.attachmentTotalBytes || 0;
    }
    return srState;
  };

  ServiceRequest.updateOne = async (filter, update) => {
    if (String(filter._id) !== String(SR_ID)) return { modifiedCount: 0 };
    if (update.$inc) {
      srState.attachmentCount += update.$inc.attachmentCount || 0;
      srState.attachmentTotalBytes += update.$inc.attachmentTotalBytes || 0;
    }
    return { modifiedCount: 1 };
  };

  CompletionReport.findOne = async (filter) =>
    String(filter.requestId) === String(SR_ID) ? reportState : null;

  // Atomic conditional approval/payment guard simulation
  CompletionReport.findOneAndUpdate = async (filter, update) => {
    if (String(filter.requestId) !== String(SR_ID)) return null;
    if (
      filter.commissionRecorded !== undefined &&
      reportState.commissionRecorded !== filter.commissionRecorded
    ) {
      return null;
    }
    if (
      filter.adminApproved !== undefined &&
      reportState.adminApproved !== filter.adminApproved
    ) {
      return null;
    }
    if (
      filter.paymentRecorded !== undefined &&
      reportState.paymentRecorded !== filter.paymentRecorded
    ) {
      return null;
    }
    if (filter.$or) {
      const matched = filter.$or.some((branch) => {
        if (branch.approvalStatus === "pending") return reportState.approvalStatus === "pending";
        if (branch.approvalStatus === "approved") {
          return reportState.approvalStatus === "approved" && reportState.adminApproved === true;
        }
        return false;
      });
      if (!matched) return null;
    }
    Object.assign(reportState, update.$set);
    return reportState;
  };

  JobAttachment.create = async (doc) => {
    if (
      failAttachmentCreateOnIndex >= 0 &&
      attachmentsStore.length === failAttachmentCreateOnIndex
    ) {
      throw new Error("Simulated MongoDB JobAttachment write failure");
    }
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

test("Concurrency - two simultaneous approval requests allow only one to succeed", async () => {
  const [r1, r2] = await Promise.all([
    apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
      method: "POST",
      body: { approved: true },
      role: "ac_manager",
    }),
    apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
      method: "POST",
      body: { approved: true },
      role: "ac_manager",
    }),
  ]);

  const statuses = [r1.status, r2.status].sort();
  assert.deepEqual(statuses, [200, 409]);
  assert.equal(reportState.adminApproved, true);
  assert.equal(reportState.commissionRecorded, true);
  assert.equal(auditRecords.length, 1);
  assert.equal(auditRecords[0].action, "EARNINGS_APPROVED");
});

test("Concurrency - two simultaneous payment requests with different TrxIDs allow only one to succeed", async () => {
  reportState.approvalStatus = "approved";
  reportState.adminApproved = true;
  reportState.commissionRecorded = true;

  const [p1, p2] = await Promise.all([
    apiJson(`/api/bookings/${SR_ID}/record-payment`, {
      method: "POST",
      body: { paymentMethod: "bKash", trxId: "TRX-CONCURRENT-111" },
      role: "ac_manager",
    }),
    apiJson(`/api/bookings/${SR_ID}/record-payment`, {
      method: "POST",
      body: { paymentMethod: "Nagad", trxId: "TRX-CONCURRENT-222" },
      role: "ac_manager",
    }),
  ]);

  const statuses = [p1.status, p2.status].sort();
  assert.deepEqual(statuses, [200, 409]);
  assert.equal(reportState.paymentRecorded, true);
  assert.equal(auditRecords.length, 1);
  assert.equal(auditRecords[0].action, "TECHNICIAN_PAYMENT_RECORDED");
});

test("Payment guards - rejects payment before approval, repeated payment, and unauthorized roles", async () => {
  // Payment before approval -> 400
  const unpaidRes = await apiJson(`/api/bookings/${SR_ID}/record-payment`, {
    method: "POST",
    body: { paymentMethod: "bKash", trxId: "TRX-EARLY-1" },
    role: "ac_manager",
  });
  assert.equal(unpaidRes.status, 400);

  // Unauthorized roles (technician, customer, owner) -> 403
  for (const role of ["technician", "customer", "owner"]) {
    const unauthApp = await apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
      method: "POST",
      body: { approved: true },
      role,
    });
    assert.equal(unauthApp.status, 403);

    const unauthPay = await apiJson(`/api/bookings/${SR_ID}/record-payment`, {
      method: "POST",
      body: { paymentMethod: "bKash", trxId: "TRX-UNAUTH" },
      role,
    });
    assert.equal(unauthPay.status, 403);
  }

  // Approve, pay once, then repeat -> 409
  await apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
    method: "POST",
    body: { approved: true },
    role: "ac_manager",
  });
  const firstPay = await apiJson(`/api/bookings/${SR_ID}/record-payment`, {
    method: "POST",
    body: { paymentMethod: "bKash", trxId: "TRX-ONCE-1" },
    role: "ac_manager",
  });
  assert.equal(firstPay.status, 200);

  const repeatPay = await apiJson(`/api/bookings/${SR_ID}/record-payment`, {
    method: "POST",
    body: { paymentMethod: "bKash", trxId: "TRX-ONCE-2" },
    role: "ac_manager",
  });
  assert.equal(repeatPay.status, 409);
});

test("Audit failure resilience - logs failure and reports auditRecorded: false without unsafe rollback", async () => {
  failAuditNext = true;
  const origErr = console.error;
  const logged = [];
  console.error = (msg) => logged.push(msg);
  try {
    const res = await apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
      method: "POST",
      body: { approved: true },
      role: "ac_manager",
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.auditRecorded, false);
    assert.equal(reportState.adminApproved, true);
    assert.ok(logged.some((l) => String(l).includes("EARNINGS_AUDIT_LOG_FAILED")));
  } finally {
    console.error = origErr;
  }
});

test("Attachment quotas - enforces cumulative count/bytes, blocks concurrent bypass, and releases quota on delete or failure", async () => {
  srState.status = "In Progress";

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

  // Concurrent upload when 1 slot remains -> only 1 succeeds, other gets 400 quota exceeded
  srState.attachmentCount = MAX_ATTACHMENTS_PER_JOB - 1;
  const [u1, u2] = await Promise.all([uploadPng("a.png"), uploadPng("b.png")]);
  assert.deepEqual([u1.status, u2.status].sort(), [201, 400]);
  assert.equal(srState.attachmentCount, MAX_ATTACHMENTS_PER_JOB);

  // Delete releases quota
  const uploadedId = (u1.status === 201 ? u1 : u2).data.attachments[0].id;
  const delRes = await apiJson(`/api/bookings/${SR_ID}/attachments/${uploadedId}`, {
    method: "DELETE",
    role: "technician",
  });
  assert.equal(delRes.status, 200);
  assert.equal(srState.attachmentCount, MAX_ATTACHMENTS_PER_JOB - 1);

  // Cumulative byte limit check
  srState.attachmentCount = 0;
  srState.attachmentTotalBytes = MAX_ATTACHMENT_BYTES_PER_JOB - 4;
  const overBytes = await uploadPng("too-big-for-remaining.png");
  assert.equal(overBytes.status, 400);
  assert.match(overBytes.data.message, /quota exceeded/i);

  // Failed DB write triggers cleanup & releases reserved quota
  srState.attachmentCount = 0;
  srState.attachmentTotalBytes = 0;
  failAttachmentCreateOnIndex = 0;
  const failedUpload = await uploadPng("cleanup.png");
  assert.equal(failedUpload.status, 500);
  assert.equal(srState.attachmentCount, 0);
  assert.equal(srState.attachmentTotalBytes, 0);
  assert.equal(attachmentsStore.length, 0);
});
