import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.JWT_SECRET = "test-jwt-secret-for-financial-and-photo";
process.env.NODE_ENV = "test";

import apiRouter from "../src/router/index.js";
import { errorHandler } from "../src/utils/errors.js";
import User from "../src/models/User.js";
import Session from "../src/models/Session.js";
import AuditLog from "../src/models/AuditLog.js";
import Notification from "../src/models/Notification.js";
import ServiceRequest from "../src/models/ServiceRequest.js";
import CompletionReport from "../src/models/CompletionReport.js";
import {
  backfillCompletionReportApprovalStatus,
  runProdReadinessMigration,
} from "../src/services/migrationService.js";
import {
  recoverOrphanAttachments,
  ORPHAN_GRACE_PERIOD_MS,
  RECOVERY_QUERY_BATCH_SIZE,
} from "../src/services/attachmentRecoveryService.js";
import { PRIVATE_LOCAL_ROOT } from "../src/services/storageService.js";

let server;
let baseUrl;

const USERS = {
  super_admin: {
    _id: new mongoose.Types.ObjectId("910000000000000000000001"),
    name: "Super Admin",
    email: "admin@genacfix.test",
    role: "super_admin",
    isActive: true,
    tokenVersion: 0,
  },
  ac_manager: {
    _id: new mongoose.Types.ObjectId("910000000000000000000002"),
    name: "AC Manager",
    email: "ac@genacfix.test",
    role: "ac_manager",
    categoryScope: "AC",
    isActive: true,
    tokenVersion: 0,
  },
  technician: {
    _id: new mongoose.Types.ObjectId("910000000000000000000003"),
    name: "Tech Alpha",
    email: "tech1@genacfix.test",
    role: "technician",
    techQualifications: ["AC"],
    techAvailability: "Available",
    isActive: true,
    tokenVersion: 0,
    profilePhotoKey: "",
    profilePhotoProvider: "",
    profilePhotoMimeType: "",
  },
  technician2: {
    _id: new mongoose.Types.ObjectId("910000000000000000000004"),
    name: "Tech Beta",
    email: "tech2@genacfix.test",
    role: "technician",
    techQualifications: ["AC"],
    techAvailability: "Available",
    isActive: true,
    tokenVersion: 0,
    profilePhotoKey: "",
    profilePhotoProvider: "",
    profilePhotoMimeType: "",
  },
  customer: {
    _id: new mongoose.Types.ObjectId("910000000000000000000005"),
    name: "Customer One",
    email: "cust@genacfix.test",
    role: "customer",
    isActive: true,
    tokenVersion: 0,
  },
};

const SR_ID = new mongoose.Types.ObjectId("920000000000000000000001");
const REPORT_ID = new mongoose.Types.ObjectId("930000000000000000000001");

let srState;
let reportState;
let auditEventsForReport;
let sharedPhotoKeyUsers = [];

function resetState() {
  srState = {
    _id: SR_ID,
    requestId: "GF-009900",
    assignedTechnicianId: USERS.technician._id,
    category: "AC",
    status: "Completed",
    totalTechnicianEarnings: 1700,
    labourUnits: 1,
    servicingCharge: 2000,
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
    manualReviewRequired: false,
    manualReviewReasons: [],
    adminApproved: false,
    commissionRecorded: false,
    approvedAt: null,
    approvedReason: "",
    paymentRecorded: false,
    paymentTrxId: "",
  };

  auditEventsForReport = [];
  USERS.technician.profilePhotoKey = "";
  USERS.technician.profilePhotoProvider = "";
  USERS.technician.profilePhotoMimeType = "";
  USERS.technician2.profilePhotoKey = "";
  USERS.technician2.profilePhotoProvider = "";
  USERS.technician2.profilePhotoMimeType = "";
  sharedPhotoKeyUsers = [];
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

async function apiJson(reqPath, { method = "GET", body, role = "ac_manager" } = {}) {
  const res = await fetch(`${baseUrl}${reqPath}`, {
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

function matchesPendingFilter(doc, filter) {
  if (String(filter.requestId) !== String(doc.requestId)) return false;
  if (filter.paymentRecorded !== undefined && doc.paymentRecorded !== filter.paymentRecorded) return false;
  if (filter.manualReviewRequired?.$ne === true && doc.manualReviewRequired === true) return false;
  if (filter.$or) {
    return filter.$or.some((b) => {
      if (b.approvalStatus === "pending") return doc.approvalStatus === "pending";
      if (b.approvalStatus === "approved") return doc.approvalStatus === "approved" && doc.adminApproved === true;
      if (b.approvalStatus?.$exists === false) {
        if (doc.approvalStatus !== undefined) return false;
        if (b.commissionRecorded !== undefined && doc.commissionRecorded !== b.commissionRecorded) return false;
        if (b.adminApproved !== undefined && doc.adminApproved !== b.adminApproved) return false;
        if (b.approvedAt !== undefined && doc.approvedAt !== b.approvedAt) return false;
        if (b.approvedReason?.$in && !b.approvedReason.$in.includes(doc.approvedReason)) return false;
        return true;
      }
      return false;
    });
  }
  return true;
}

before(async () => {
  Session.findOne = async () => ({ _id: "sess-fin", userId: USERS.super_admin._id });

  const findUserById = (id) =>
    Object.values(USERS).find((u) => u._id.toString() === String(id)) || null;

  User.findById = (id) => {
    const user = findUserById(id);
    const result = user ? { ...user } : null;
    if (result) {
      result.select = async () => findUserById(id);
    }
    return Object.assign(Promise.resolve(findUserById(id)), {
      select: async () => findUserById(id),
    });
  };

  User.findOne = (filter) => ({
    select: async () => {
      const u = findUserById(filter._id);
      if (!u || (filter.role && u.role !== filter.role)) return null;
      return u;
    },
  });

  User.find = (filter) => ({
    select: () => ({
      sort: () => ({
        lean: async () =>
          Object.values(USERS).filter((u) =>
            filter.role === "technician" ? u.role === "technician" : true
          ),
      }),
    }),
  });

  User.updateOne = async (filter, update) => {
    const u = findUserById(filter._id);
    if (!u) return { modifiedCount: 0 };
    if (update.$set) Object.assign(u, update.$set);
    return { modifiedCount: 1 };
  };

  User.exists = async (filter) => {
    const match = Object.values(USERS).find(
      (u) =>
        (!filter._id?.$ne || String(u._id) !== String(filter._id.$ne)) &&
        u.profilePhotoKey === filter.profilePhotoKey
    );
    if (match) return { _id: match._id };
    return sharedPhotoKeyUsers.includes(filter.profilePhotoKey)
      ? { _id: new mongoose.Types.ObjectId() }
      : null;
  };

  Notification.create = async (doc) => doc;
  AuditLog.create = async (doc) => doc;
  AuditLog.find = () => ({
    sort: () => ({
      lean: async () => auditEventsForReport,
    }),
  });

  ServiceRequest.findById = async (id) =>
    String(id) === String(SR_ID) ? srState : null;
  ServiceRequest.aggregate = async () => [];

  CompletionReport.findOne = async (filter) =>
    String(filter.requestId) === String(SR_ID) ? reportState : null;

  CompletionReport.updateOne = async (filter, update) => {
    if (String(filter._id) !== String(reportState._id)) return { modifiedCount: 0 };
    if (update.$set) Object.assign(reportState, update.$set);
    return { modifiedCount: 1 };
  };

  CompletionReport.findOneAndUpdate = async (filter, update) => {
    if (!matchesPendingFilter(reportState, filter)) return null;
    Object.assign(reportState, update.$set);
    return reportState;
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
  await fs.rm(path.join(PRIVATE_LOCAL_ROOT, "technicians"), { recursive: true, force: true }).catch(() => {});
});

beforeEach(() => {
  resetState();
});

test("1. Ambiguous legacy report cannot be approved (409)", async () => {
  delete reportState.approvalStatus;
  reportState.manualReviewRequired = true;
  reportState.manualReviewReasons = ["Conflicting audit history"];

  const res = await apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
    method: "POST",
    body: { approved: true },
  });
  assert.equal(res.status, 409);
  assert.match(res.data.message, /manual review/i);
});

test("2. Ambiguous legacy report cannot be rejected (409)", async () => {
  delete reportState.approvalStatus;
  reportState.manualReviewRequired = true;

  const res = await apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
    method: "POST",
    body: { approved: false, reason: "Attempt reject" },
  });
  assert.equal(res.status, 409);
  assert.match(res.data.message, /manual review/i);
});

test("3. Ambiguous legacy report cannot be paid (409)", async () => {
  delete reportState.approvalStatus;
  reportState.adminApproved = true;
  reportState.commissionRecorded = true;
  reportState.manualReviewRequired = true;

  const res = await apiJson(`/api/bookings/${SR_ID}/record-payment`, {
    method: "POST",
    body: { paymentMethod: "bKash", trxId: "TRX-AMB-1" },
  });
  assert.equal(res.status, 409);
  assert.match(res.data.message, /manual review/i);
});

test("4. Conflicting AuditLog history on unmigrated legacy report is blocked at runtime (409)", async () => {
  // Report has NOT been migrated yet: approvalStatus is missing, manualReviewRequired is false
  delete reportState.approvalStatus;
  reportState.manualReviewRequired = false;
  auditEventsForReport = [
    { action: "EARNINGS_REJECTED", createdAt: new Date("2026-01-01") },
    { action: "EARNINGS_APPROVED", createdAt: new Date("2026-01-02") },
  ];

  const appRes = await apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
    method: "POST",
    body: { approved: true },
  });
  assert.equal(appRes.status, 409);
  assert.match(appRes.data.message, /manual review/i);
  assert.equal(reportState.manualReviewRequired, true);

  // Also blocked for payment even if legacy approval flags were set
  reportState.manualReviewRequired = false;
  reportState.adminApproved = true;
  reportState.commissionRecorded = true;
  const payRes = await apiJson(`/api/bookings/${SR_ID}/record-payment`, {
    method: "POST",
    body: { paymentMethod: "bKash", trxId: "TRX-CONFLICT-1" },
  });
  assert.equal(payRes.status, 409);
});

test("5. Valid legacy report remains actionable (approve then pay)", async () => {
  delete reportState.approvalStatus;

  const appRes = await apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
    method: "POST",
    body: { approved: true },
  });
  assert.equal(appRes.status, 200);
  assert.equal(reportState.approvalStatus, "approved");

  // Simulate valid legacy approved report without approvalStatus for payment
  delete reportState.approvalStatus;
  const payRes = await apiJson(`/api/bookings/${SR_ID}/record-payment`, {
    method: "POST",
    body: { paymentMethod: "bKash", trxId: "TRX-VALID-LEG-1" },
  });
  assert.equal(payRes.status, 200);
  assert.equal(reportState.paymentRecorded, true);
});

test("6. Rejected report remains unpayable (400)", async () => {
  reportState.approvalStatus = "rejected";
  const res = await apiJson(`/api/bookings/${SR_ID}/record-payment`, {
    method: "POST",
    body: { paymentMethod: "bKash", trxId: "TRX-REJ-1" },
  });
  assert.equal(res.status, 400);
  assert.match(res.data.message, /rejected/i);
});

test("7. Concurrent approval/rejection remains atomic", async () => {
  const [r1, r2] = await Promise.all([
    apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
      method: "POST",
      body: { approved: true },
    }),
    apiJson(`/api/bookings/${SR_ID}/approve-earnings`, {
      method: "POST",
      body: { approved: false, reason: "Concurrent reject" },
    }),
  ]);
  assert.deepEqual([r1.status, r2.status].sort(), [200, 409]);
});

test("8. Dry-run reports manual-review records without database writes", async () => {
  let writes = 0;
  const legacyCRs = [
    { _id: "cr-amb", requestId: "sr-1", paymentRecorded: true, adminApproved: false, commissionRecorded: false },
  ];
  const MockCR = {
    find: () => ({ lean: async () => legacyCRs }),
    updateOne: async () => {
      writes += 1;
      return { modifiedCount: 1 };
    },
  };
  const MockAudit = { find: () => ({ sort: () => ({ lean: async () => [] }) }) };
  const MockSR = { find: () => ({ select: () => ({ lean: async () => [] }) }) };

  const res = await runProdReadinessMigration({
    dryRun: true,
    ServiceRequestModel: MockSR,
    CompletionReportModel: MockCR,
    AuditLogModel: MockAudit,
  });

  assert.equal(writes, 0);
  assert.equal(res.approvalSummary.ambiguous, 1);
  assert.equal(res.approvalSummary.markedManualReview, 0);
  assert.equal(res.approvalSummary.proposedManualReviews.length, 1);
  assert.equal(res.approvalSummary.proposedManualReviews[0].reportId, "cr-amb");
});

test("9. Live migration marks ambiguous reports for manual review and is idempotent", async () => {
  const legacyCRs = [
    { _id: "cr-amb-1", requestId: "sr-1", paymentRecorded: true, adminApproved: false, commissionRecorded: false },
  ];
  const MockCR = {
    find: (q) => ({
      lean: async () =>
        legacyCRs.filter(
          (d) =>
            d.approvalStatus === undefined &&
            (!q.manualReviewRequired?.$ne || d.manualReviewRequired !== true)
        ),
    }),
    updateOne: async (filter, update) => {
      const doc = legacyCRs.find(
        (d) => d._id === filter._id && d.manualReviewRequired !== true
      );
      if (!doc) return { modifiedCount: 0 };
      Object.assign(doc, update.$set);
      return { modifiedCount: 1 };
    },
  };
  const MockAudit = { find: () => ({ sort: () => ({ lean: async () => [] }) }) };

  const run1 = await backfillCompletionReportApprovalStatus({
    CompletionReportModel: MockCR,
    AuditLogModel: MockAudit,
  });
  assert.equal(run1.markedManualReview, 1);
  assert.equal(legacyCRs[0].manualReviewRequired, true);
  assert.equal(legacyCRs[0].approvalStatus, undefined);

  const run2 = await backfillCompletionReportApprovalStatus({
    CompletionReportModel: MockCR,
    AuditLogModel: MockAudit,
  });
  assert.equal(run2.scanned, 0);
  assert.equal(run2.markedManualReview, 0);
});

test("10. Large orphan recovery candidate lists are queried in batches", async () => {
  const total = RECOVERY_QUERY_BATCH_SIZE * 2 + 250; // 1250 objects -> 3 batches
  const oldTime = new Date(Date.now() - ORPHAN_GRACE_PERIOD_MS - 60000);
  const objects = Array.from({ length: total }, (_, i) => ({
    key: `jobs/720000000000000000000001/before_inspection/file-${i}.png`,
    lastModified: oldTime,
    size: 100,
  }));

  const batchSizes = [];
  const MockJA = {
    find: (q) => {
      batchSizes.push(q.storageKey.$in.length);
      return {
        select: () => ({
          lean: async () =>
            q.storageKey.$in.map((k) => ({ storageKey: k })),
        }),
      };
    },
  };

  const res = await recoverOrphanAttachments({
    JobAttachmentModel: MockJA,
    listObjects: async () => objects,
    deleteObject: async () => {},
    logger: () => {},
  });

  assert.deepEqual(batchSizes, [
    RECOVERY_QUERY_BATCH_SIZE,
    RECOVERY_QUERY_BATCH_SIZE,
    250,
  ]);
  assert.equal(res.skippedReferenced, total);
  assert.equal(res.orphanCandidates, 0);
});

test("11. Technician photo upload authorization & validation (Super Admin only, valid image)", async () => {
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const form = new FormData();
  form.append("photo", new Blob([pngBytes], { type: "image/png" }), "tech.png");

  // Non-super_admin (ac_manager) -> 403
  const mgrRes = await fetch(`${baseUrl}/api/admin/staff/${USERS.technician._id}/photo`, {
    method: "POST",
    headers: { Cookie: makeCookie("ac_manager") },
    body: form,
  });
  assert.equal(mgrRes.status, 403);

  // Super Admin -> 200
  const okForm = new FormData();
  okForm.append("photo", new Blob([pngBytes], { type: "image/png" }), "tech.png");
  const adminRes = await fetch(`${baseUrl}/api/admin/staff/${USERS.technician._id}/photo`, {
    method: "POST",
    headers: { Cookie: makeCookie("super_admin") },
    body: okForm,
  });
  assert.equal(adminRes.status, 200);
  const okData = await adminRes.json();
  assert.equal(okData.hasProfilePhoto, true);
  assert.match(okData.profilePhotoUrl, /\/api\/bookings\/technicians\/.+\/photo/);

  // Super Admin can stream it; Technician can stream own photo
  const streamRes = await fetch(`${baseUrl}${okData.profilePhotoUrl}`, {
    headers: { Cookie: makeCookie("technician") },
  });
  assert.equal(streamRes.status, 200);
});

test("12. Customer cannot access private Technician photo (403)", async () => {
  USERS.technician.profilePhotoKey = "technicians/1/profile/a.png";
  const res = await fetch(`${baseUrl}/api/bookings/technicians/${USERS.technician._id}/photo`, {
    headers: { Cookie: makeCookie("customer") },
  });
  assert.equal(res.status, 403);
});

test("13. Technician cannot modify another Technician's photo or view another's photo (403)", async () => {
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const form = new FormData();
  form.append("photo", new Blob([pngBytes], { type: "image/png" }), "tech.png");

  const modRes = await fetch(`${baseUrl}/api/admin/staff/${USERS.technician2._id}/photo`, {
    method: "POST",
    headers: { Cookie: makeCookie("technician") },
    body: form,
  });
  assert.equal(modRes.status, 403);

  USERS.technician2.profilePhotoKey = "technicians/2/profile/b.png";
  const viewRes = await fetch(`${baseUrl}/api/bookings/technicians/${USERS.technician2._id}/photo`, {
    headers: { Cookie: makeCookie("technician") },
  });
  assert.equal(viewRes.status, 403);
});

test("14. Profile photo replacement preserves objects still referenced by another User", async () => {
  const sharedRelKey = `technicians/${USERS.technician._id}/profile/shared-test.png`;
  const sharedAbsPath = path.join(PRIVATE_LOCAL_ROOT, sharedRelKey);
  await fs.mkdir(path.dirname(sharedAbsPath), { recursive: true });
  await fs.writeFile(sharedAbsPath, Buffer.from([0x89, 0x50, 0x4e, 0x47]));

  USERS.technician.profilePhotoKey = sharedRelKey;
  USERS.technician.profilePhotoProvider = "local_private";
  sharedPhotoKeyUsers.push(sharedRelKey);

  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const form = new FormData();
  form.append("photo", new Blob([pngBytes], { type: "image/png" }), "new.png");

  const res = await fetch(`${baseUrl}/api/admin/staff/${USERS.technician._id}/photo`, {
    method: "POST",
    headers: { Cookie: makeCookie("super_admin") },
    body: form,
  });
  assert.equal(res.status, 200);

  // Shared file must still exist on disk because another User references it
  await fs.access(sharedAbsPath);
});

test("15. Missing profile photo returns null URL / 404 and frontend provides default avatar", async () => {
  const listRes = await apiJson("/api/bookings/technicians", { role: "ac_manager" });
  assert.equal(listRes.status, 200);
  const tech = listRes.data.technicians.find(
    (t) => String(t._id) === String(USERS.technician._id)
  );
  assert.equal(tech.hasProfilePhoto, false);
  assert.equal(tech.profilePhotoUrl, null);

  const photoRes = await fetch(`${baseUrl}/api/bookings/technicians/${USERS.technician._id}/photo`, {
    headers: { Cookie: makeCookie("ac_manager") },
  });
  assert.equal(photoRes.status, 404);

  const avatarSrc = await fs.readFile(
    path.resolve("Frontend/src/components/portal/TechnicianAvatar.jsx"),
    "utf8"
  );
  assert.match(avatarSrc, /default avatar/i);
  assert.match(avatarSrc, /getInitials/);
});
