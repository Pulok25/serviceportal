import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.JWT_SECRET = "test-jwt-secret-for-rc-remediation";
process.env.NODE_ENV = "test";

import apiRouter from "../src/router/index.js";
import { errorHandler } from "../src/utils/errors.js";
import User from "../src/models/User.js";
import Session from "../src/models/Session.js";
import Equipment from "../src/models/Equipment.js";
import Counter from "../src/models/Counter.js";
import SystemSettings from "../src/models/SystemSettings.js";
import Notification from "../src/models/Notification.js";
import AuditLog from "../src/models/AuditLog.js";
import ServiceRequest from "../src/models/ServiceRequest.js";
import CompletionReport from "../src/models/CompletionReport.js";
import JobAttachment from "../src/models/JobAttachment.js";
import {
  parseMigrationArgs,
  backfillServiceRequestQuotas,
  backfillCompletionReportApprovalStatus,
  runProdReadinessMigration,
} from "../src/services/migrationService.js";
import {
  parseRecoveryArgs,
  isEligibleJobAttachmentKey,
  recoverOrphanAttachments,
  ORPHAN_GRACE_PERIOD_MS,
} from "../src/services/attachmentRecoveryService.js";
import { canUserAccessJobAttachments } from "../src/controllers/attachmentController.js";
import {
  MAX_ATTACHMENTS_PER_JOB,
  MAX_ATTACHMENT_BYTES_PER_JOB,
} from "../src/services/storageService.js";

let server;
let baseUrl;

const USERS = {
  customer: {
    _id: new mongoose.Types.ObjectId("810000000000000000000001"),
    name: "Customer One",
    email: "cust@genacfix.test",
    role: "customer",
    isActive: true,
    tokenVersion: 0,
  },
  technician: {
    _id: new mongoose.Types.ObjectId("810000000000000000000002"),
    name: "Tech One",
    email: "tech@genacfix.test",
    role: "technician",
    isActive: true,
    tokenVersion: 0,
  },
  ac_manager: {
    _id: new mongoose.Types.ObjectId("810000000000000000000003"),
    name: "AC Manager",
    email: "ac@genacfix.test",
    role: "ac_manager",
    categoryScope: "AC",
    isActive: true,
    tokenVersion: 0,
  },
};

const EQUIPMENT_ID = new mongoose.Types.ObjectId("820000000000000000000001");
const SR_ID = new mongoose.Types.ObjectId("830000000000000000000001");
const REPORT_ID = new mongoose.Types.ObjectId("840000000000000000000001");

let srState;
let createdBookings;
let attachmentsStore;
let reportState;
let seqCounter = 100;

function resetState() {
  // Raw legacy ServiceRequest hydrated via Mongoose without new quota fields
  srState = ServiceRequest.hydrate({
    _id: SR_ID,
    requestId: "GF-000900",
    customerId: USERS.customer._id,
    equipmentId: EQUIPMENT_ID,
    category: "AC",
    serviceType: "repair",
    bookingType: "scheduled",
    status: "In Progress",
    address: "123 Dhaka Road",
    problemDescription: "AC cooling issue",
    visitFeeAmount: 500,
    assignedTechnicianId: USERS.technician._id,
  });

  createdBookings = [];
  attachmentsStore = [];
  reportState = {
    _id: REPORT_ID,
    requestId: SR_ID,
    technicianId: USERS.technician._id,
    approvalStatus: "rejected",
    adminApproved: false,
    commissionRecorded: false,
    paymentRecorded: false,
  };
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

before(async () => {
  Session.findOne = async () => ({ _id: "sess-rc", userId: USERS.customer._id });
  User.findById = async (id) =>
    Object.values(USERS).find((u) => u._id.toString() === String(id)) || null;
  User.find = () => ({ select: () => ({ lean: async () => [] }) });
  Notification.create = async (doc) => doc;
  Notification.insertMany = async (docs) => docs;
  AuditLog.create = async (doc) => doc;
  SystemSettings.findOne = async () => ({
    emergencyStartHour: "00:00",
    emergencyEndHour: "23:59",
    emergencyVisitFee: 1000,
    scheduledVisitFee: 500,
  });
  Counter.findOneAndUpdate = async () => ({ seq: ++seqCounter });

  Equipment.findOne = async (filter) => {
    if (String(filter._id) !== String(EQUIPMENT_ID)) return null;
    return {
      _id: EQUIPMENT_ID,
      ownerId: USERS.customer._id,
      category: "AC",
      brand: "Daikin",
      model: "Split-2T",
      isArchived: false,
    };
  };

  ServiceRequest.findOne = async () => null;
  ServiceRequest.findById = async (id) =>
    String(id) === String(SR_ID) ? srState : null;

  ServiceRequest.create = async (payload) => {
    const doc = { _id: new mongoose.Types.ObjectId(), ...payload };
    createdBookings.push(doc);
    return doc;
  };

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
    if (update.$set) Object.assign(srState, update.$set);
    if (update.$inc) {
      srState.attachmentCount += update.$inc.attachmentCount || 0;
      srState.attachmentTotalBytes += update.$inc.attachmentTotalBytes || 0;
    }
    return srState;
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

  CompletionReport.findOneAndUpdate = async () => null;
  CompletionReport.findOne = async (filter) =>
    String(filter.requestId) === String(SR_ID) ? reportState : null;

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

test("1. Legacy ServiceRequest missing attachmentQuotaInitialized hydrates to false and triggers lazy init", async () => {
  // Verify Mongoose schema default does NOT mask missing MongoDB field as true
  assert.equal(srState.attachmentQuotaInitialized, false);

  const res = await uploadPng("raw-legacy.png");
  assert.equal(res.status, 201);
  assert.equal(srState.attachmentQuotaInitialized, true);
  assert.equal(srState.attachmentCount, 1);
  assert.equal(srState.attachmentTotalBytes, 9);
});

test("2. Legacy job with existing attachments counts them accurately during lazy init", async () => {
  attachmentsStore.push(
    { _id: new mongoose.Types.ObjectId(), requestId: SR_ID, sizeBytes: 1200 },
    { _id: new mongoose.Types.ObjectId(), requestId: SR_ID, sizeBytes: 800 }
  );

  const res = await uploadPng("third.png");
  assert.equal(res.status, 201);
  assert.equal(srState.attachmentQuotaInitialized, true);
  assert.equal(srState.attachmentCount, 3);
  assert.equal(srState.attachmentTotalBytes, 2009);
});

test("3. New customer booking explicitly initializes quota fields", async () => {
  const res = await fetch(`${baseUrl}/api/bookings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: makeCookie("customer"),
    },
    body: JSON.stringify({
      equipmentId: EQUIPMENT_ID.toString(),
      serviceType: "repair",
      bookingType: "scheduled",
      problemDescription: "Compressor making loud noise",
      address: "House 12, Road 4, Dhaka",
      scheduledAt: new Date(Date.now() + 86400000).toISOString(),
    }),
  });
  assert.equal(res.status, 201);
  assert.equal(createdBookings.length, 1);
  assert.equal(createdBookings[0].attachmentQuotaInitialized, true);
  assert.equal(createdBookings[0].attachmentCount, 0);
  assert.equal(createdBookings[0].attachmentTotalBytes, 0);
});

test("3b. New customer booking starts as Submitted, never a closed state", async () => {
  const before = createdBookings.length;
  const res = await fetch(`${baseUrl}/api/bookings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: makeCookie("customer"),
    },
    body: JSON.stringify({
      equipmentId: EQUIPMENT_ID.toString(),
      serviceType: "repair",
      bookingType: "scheduled",
      problemDescription: "Outdoor unit trips the breaker",
      address: "House 3, Road 9, Dhaka",
      scheduledAt: new Date(Date.now() + 86400000).toISOString(),
    }),
  });
  assert.equal(res.status, 201);
  const created = createdBookings[before];
  assert.equal(created.status, "Submitted");
  assert.equal(created.statusHistory[0].status, "Submitted");
  assert.equal(created.statusHistory[0].note, "Booking created");
});

test("4. Staff booking explicitly initializes quota fields", async () => {
  const res = await fetch(`${baseUrl}/api/bookings/staff-create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: makeCookie("ac_manager"),
    },
    body: JSON.stringify({
      customerId: USERS.customer._id.toString(),
      equipmentId: EQUIPMENT_ID.toString(),
      serviceType: "maintenance",
      bookingType: "scheduled",
      problemDescription: "Routine maintenance",
      address: "Banani, Dhaka",
      scheduledAt: new Date(Date.now() + 86400000).toISOString(),
    }),
  });
  assert.equal(res.status, 201);
  assert.equal(createdBookings.length, 1);
  assert.equal(createdBookings[0].attachmentQuotaInitialized, true);
  assert.equal(createdBookings[0].attachmentCount, 0);
  assert.equal(createdBookings[0].attachmentTotalBytes, 0);
});

test("5. Concurrent quota initialization does not bypass quota limits or undercount", async () => {
  // Pre-seed 19 attachments on a legacy job (limit is 20)
  for (let i = 0; i < MAX_ATTACHMENTS_PER_JOB - 1; i++) {
    attachmentsStore.push({
      _id: new mongoose.Types.ObjectId(),
      requestId: SR_ID,
      sizeBytes: 100,
    });
  }

  const [r1, r2] = await Promise.all([
    uploadPng("concurrent-a.png"),
    uploadPng("concurrent-b.png"),
  ]);

  assert.deepEqual([r1.status, r2.status].sort(), [201, 400]);
  assert.equal(srState.attachmentQuotaInitialized, true);
  assert.equal(srState.attachmentCount, MAX_ATTACHMENTS_PER_JOB);
  assert.equal(attachmentsStore.length, MAX_ATTACHMENTS_PER_JOB);
});

test("6. Migration dry-run performs zero writes and CLI rejects unknown flags", async () => {
  assert.deepEqual(parseMigrationArgs(["--dry-run"]), { dryRun: true });
  assert.deepEqual(parseMigrationArgs([]), { dryRun: false });
  assert.throws(() => parseMigrationArgs(["--unknown"]), /Unknown migration argument/);

  let srWrites = 0;
  let crWrites = 0;
  const legacySRs = [{ _id: "sr-1" }];
  const legacyCRs = [
    { _id: "cr-1", requestId: "sr-1", adminApproved: true, commissionRecorded: true, paymentRecorded: true },
    { _id: "cr-2", requestId: "sr-2", adminApproved: false, commissionRecorded: false, paymentRecorded: false },
  ];

  const MockSR = {
    find: () => ({ select: () => ({ lean: async () => legacySRs }) }),
    updateOne: async () => {
      srWrites += 1;
      return { modifiedCount: 1 };
    },
  };
  const MockJA = {
    aggregate: async () => [{ _id: "sr-1", count: 2, totalBytes: 500 }],
  };
  const MockCR = {
    find: () => ({ lean: async () => legacyCRs }),
    updateOne: async () => {
      crWrites += 1;
      return { modifiedCount: 1 };
    },
  };
  const MockAudit = {
    find: () => ({ sort: () => ({ lean: async () => [] }) }),
  };

  const result = await runProdReadinessMigration({
    dryRun: true,
    ServiceRequestModel: MockSR,
    JobAttachmentModel: MockJA,
    CompletionReportModel: MockCR,
    AuditLogModel: MockAudit,
  });

  assert.equal(srWrites, 0);
  assert.equal(crWrites, 0);
  assert.equal(result.dryRun, true);
  assert.equal(result.quotaSummary.scanned, 1);
  assert.equal(result.quotaSummary.eligible, 1);
  assert.equal(result.quotaSummary.updated, 0);
  assert.equal(result.quotaSummary.proposedUpdates.length, 1);
  assert.equal(result.approvalSummary.scanned, 2);
  assert.equal(result.approvalSummary.eligible, 2);
  assert.equal(result.approvalSummary.updated, 0);
  assert.equal(result.approvalSummary.proposedUpdates.length, 2);
});

test("7. Normal migration remains idempotent and does not overwrite existing values", async () => {
  const srs = [
    { _id: "sr-leg", attachmentQuotaInitialized: false, attachmentCount: 0, attachmentTotalBytes: 0 },
    { _id: "sr-ok", attachmentQuotaInitialized: true, attachmentCount: 5, attachmentTotalBytes: 999 },
  ];
  const crs = [
    { _id: "cr-leg", requestId: "sr-leg", adminApproved: true, commissionRecorded: true, paymentRecorded: false },
    { _id: "cr-ok", requestId: "sr-ok", approvalStatus: "rejected", adminApproved: false, commissionRecorded: false },
  ];

  const MockSR = {
    find: (q) => ({
      select: () => ({
        lean: async () =>
          q.attachmentQuotaInitialized?.$ne === true
            ? srs.filter((d) => d.attachmentQuotaInitialized !== true)
            : srs,
      }),
    }),
    updateOne: async (filter, update) => {
      const doc = srs.find(
        (d) => d._id === filter._id && d.attachmentQuotaInitialized !== true
      );
      if (!doc) return { modifiedCount: 0 };
      Object.assign(doc, update.$set);
      return { modifiedCount: 1 };
    },
  };
  const MockJA = { aggregate: async () => [{ _id: "sr-leg", count: 3, totalBytes: 300 }] };
  const MockCR = {
    find: () => ({ lean: async () => crs.filter((d) => d.approvalStatus === undefined) }),
    updateOne: async (filter, update) => {
      const doc = crs.find((d) => d._id === filter._id && d.approvalStatus === undefined);
      if (!doc) return { modifiedCount: 0 };
      doc.approvalStatus = update.$set.approvalStatus;
      return { modifiedCount: 1 };
    },
  };
  const MockAudit = { find: () => ({ sort: () => ({ lean: async () => [] }) }) };

  const run1 = await runProdReadinessMigration({
    dryRun: false,
    ServiceRequestModel: MockSR,
    JobAttachmentModel: MockJA,
    CompletionReportModel: MockCR,
    AuditLogModel: MockAudit,
  });
  assert.equal(run1.quotaSummary.updated, 1);
  assert.equal(run1.approvalSummary.updated, 1);
  assert.equal(srs[1].attachmentCount, 5);
  assert.equal(crs[1].approvalStatus, "rejected");

  const run2 = await runProdReadinessMigration({
    dryRun: false,
    ServiceRequestModel: MockSR,
    JobAttachmentModel: MockJA,
    CompletionReportModel: MockCR,
    AuditLogModel: MockAudit,
  });
  assert.equal(run2.quotaSummary.scanned, 0);
  assert.equal(run2.quotaSummary.updated, 0);
  assert.equal(run2.approvalSummary.scanned, 0);
  assert.equal(run2.approvalSummary.updated, 0);
});

test("8. Conflicting approval and rejection audit events become ambiguous", async () => {
  const crs = [
    { _id: "cr-conflict", requestId: "sr-1", adminApproved: false, commissionRecorded: false, paymentRecorded: false },
  ];
  const MockCR = {
    find: () => ({ lean: async () => crs }),
    updateOne: async (filter, update) => {
      const doc = crs.find((d) => d._id === filter._id && d.manualReviewRequired !== true);
      if (!doc) return { modifiedCount: 0 };
      Object.assign(doc, update.$set);
      return { modifiedCount: 1 };
    },
  };
  const MockAudit = {
    find: () => ({
      sort: () => ({
        lean: async () => [
          { action: "EARNINGS_REJECTED", createdAt: new Date("2026-01-01") },
          { action: "EARNINGS_APPROVED", createdAt: new Date("2026-01-02") },
        ],
      }),
    }),
  };

  const sum = await backfillCompletionReportApprovalStatus({
    CompletionReportModel: MockCR,
    AuditLogModel: MockAudit,
  });
  assert.equal(sum.ambiguous, 1);
  assert.equal(sum.markedManualReview, 1);
  assert.equal(sum.updated, 0);
  assert.equal(crs[0].manualReviewRequired, true);
  assert.equal(crs[0].approvalStatus, undefined);
  assert.equal(sum.ambiguousReports[0].reportId, "cr-conflict");
  assert.ok(sum.ambiguousReports[0].reasons.some((r) => /both EARNINGS_APPROVED and EARNINGS_REJECTED/i.test(r)));
});

test("9. Contradictory historical payment/approval/timestamp flags become ambiguous", async () => {
  const crs = [
    { _id: "cr-paid-unapproved", requestId: "sr-1", paymentRecorded: true, adminApproved: false, commissionRecorded: false },
    { _id: "cr-rejected-paid", requestId: "sr-2", paymentRecorded: true, adminApproved: true, commissionRecorded: true },
    {
      _id: "cr-bad-ts",
      requestId: "sr-3",
      adminApproved: true,
      commissionRecorded: true,
      paymentRecorded: true,
      approvedAt: new Date("2026-02-10"),
      paymentRecordedAt: new Date("2026-02-01"),
    },
    { _id: "cr-split-flags", requestId: "sr-4", adminApproved: true, commissionRecorded: false, paymentRecorded: false },
  ];

  const MockCR = {
    find: () => ({ lean: async () => crs }),
    updateOne: async (filter, update) => {
      const doc = crs.find((d) => d._id === filter._id && d.manualReviewRequired !== true);
      if (!doc) return { modifiedCount: 0 };
      Object.assign(doc, update.$set);
      return { modifiedCount: 1 };
    },
  };
  const MockAudit = {
    find: ({ entityId }) => ({
      sort: () => ({
        lean: async () =>
          entityId === "cr-rejected-paid" ? [{ action: "EARNINGS_REJECTED" }] : [],
      }),
    }),
  };

  const sum = await backfillCompletionReportApprovalStatus({
    CompletionReportModel: MockCR,
    AuditLogModel: MockAudit,
  });
  assert.equal(sum.scanned, 4);
  assert.equal(sum.ambiguous, 4);
  assert.equal(sum.markedManualReview, 4);
  assert.equal(sum.updated, 0);
  assert.equal(sum.ambiguousReports.length, 4);
});

test("10. Partial migration failure preserves original error and reports progress", async () => {
  const MockSR = {
    find: () => ({ select: () => ({ lean: async () => [{ _id: "sr-1" }] }) }),
    updateOne: async () => ({ modifiedCount: 1 }),
  };
  const MockJA = { aggregate: async () => [{ _id: "sr-1", count: 1, totalBytes: 10 }] };
  const MockCR = {
    find: () => ({
      lean: async () => [
        { _id: "cr-1", requestId: "sr-1", adminApproved: true, commissionRecorded: true },
        { _id: "cr-2", requestId: "sr-2", adminApproved: true, commissionRecorded: true },
      ],
    }),
    updateOne: async (filter) => {
      if (filter._id === "cr-2") throw new Error("Simulated DB connection drop");
      return { modifiedCount: 1 };
    },
  };
  const MockAudit = { find: () => ({ sort: () => ({ lean: async () => [] }) }) };

  await assert.rejects(
    () =>
      runProdReadinessMigration({
        dryRun: false,
        ServiceRequestModel: MockSR,
        JobAttachmentModel: MockJA,
        CompletionReportModel: MockCR,
        AuditLogModel: MockAudit,
      }),
    (err) => {
      assert.equal(err.message, "Simulated DB connection drop");
      assert.equal(err.migrationContext.lastCompletedStage, "backfill_service_request_quotas");
      assert.equal(err.migrationContext.progress.quotaSummary.updated, 1);
      assert.equal(err.migrationContext.partialStageSummary.updated, 1);
      assert.equal(err.migrationContext.partialStageSummary.failed, 1);
      return true;
    }
  );
});

test("11. Rejected CompletionReport cannot be paid", async () => {
  srState.status = "Completed";
  const res = await fetch(`${baseUrl}/api/bookings/${SR_ID}/record-payment`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: makeCookie("ac_manager"),
    },
    body: JSON.stringify({ paymentMethod: "bKash", trxId: "TRX-REJ-PAY-1" }),
  });
  assert.equal(res.status, 400);
  const data = await res.json();
  assert.match(data.message, /rejected/i);
});

test("12. Existing attachment RBAC, quota bounds, and safe orphan recovery rules", async () => {
  const sr = {
    customerId: USERS.customer._id,
    assignedTechnicianId: USERS.technician._id,
    category: "AC",
  };
  assert.equal(canUserAccessJobAttachments(USERS.customer, sr), true);
  assert.equal(canUserAccessJobAttachments(USERS.technician, sr), true);
  assert.equal(canUserAccessJobAttachments(USERS.ac_manager, sr), true);
  assert.equal(
    canUserAccessJobAttachments({ _id: new mongoose.Types.ObjectId(), role: "customer" }, sr),
    false
  );

  assert.equal(MAX_ATTACHMENTS_PER_JOB, 20);
  assert.equal(MAX_ATTACHMENT_BYTES_PER_JOB, 150 * 1024 * 1024);

  // Orphan recovery safety checks
  assert.deepEqual(parseRecoveryArgs([]), { confirmDelete: false });
  assert.deepEqual(parseRecoveryArgs(["--confirm-delete"]), { confirmDelete: true });
  assert.throws(() => parseRecoveryArgs(["--bad"]), /Unknown recovery argument/);

  assert.equal(
    isEligibleJobAttachmentKey("jobs/720000000000000000000001/before_inspection/a.png"),
    true
  );
  assert.equal(isEligibleJobAttachmentKey("other/720000000000000000000001/a.png"), false);
  assert.equal(isEligibleJobAttachmentKey("jobs/not-an-objectid/before_inspection/a.png"), false);

  const now = Date.now();
  const oldTime = new Date(now - ORPHAN_GRACE_PERIOD_MS - 60000);
  const recentTime = new Date(now - 5 * 60 * 1000);

  const objects = [
    { key: "unrelated/secret.txt", lastModified: oldTime, size: 10 },
    { key: "jobs/720000000000000000000001/before_inspection/recent.png", lastModified: recentTime, size: 10 },
    { key: "jobs/720000000000000000000001/before_inspection/referenced.png", lastModified: oldTime, size: 10 },
    { key: "jobs/720000000000000000000001/after_repair/orphan.png", lastModified: oldTime, size: 10 },
  ];
  const deletedKeys = [];
  const MockJA = {
    find: () => ({
      select: () => ({
        lean: async () => [
          { storageKey: "jobs/720000000000000000000001/before_inspection/referenced.png" },
        ],
      }),
    }),
  };

  // Dry-run by default: deletes 0
  const dryRes = await recoverOrphanAttachments({
    nowMs: now,
    JobAttachmentModel: MockJA,
    listObjects: async () => objects,
    deleteObject: async (k) => deletedKeys.push(k),
    logger: () => {},
  });
  assert.equal(dryRes.dryRun, true);
  assert.equal(dryRes.orphanCandidates, 1);
  assert.equal(dryRes.deleted, 0);
  assert.equal(deletedKeys.length, 0);

  // Explicit confirmDelete: deletes only the old unreferenced job attachment
  const liveRes = await recoverOrphanAttachments({
    confirmDelete: true,
    nowMs: now,
    JobAttachmentModel: MockJA,
    listObjects: async () => objects,
    deleteObject: async (k) => deletedKeys.push(k),
    logger: () => {},
  });
  assert.equal(liveRes.dryRun, false);
  assert.equal(liveRes.deleted, 1);
  assert.deepEqual(deletedKeys, ["jobs/720000000000000000000001/after_repair/orphan.png"]);
});
