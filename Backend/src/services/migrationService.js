import ServiceRequest from "../models/ServiceRequest.js";
import JobAttachment from "../models/JobAttachment.js";
import CompletionReport from "../models/CompletionReport.js";
import AuditLog from "../models/AuditLog.js";

/**
 * Explicit, fail-closed CLI argument parser for the production readiness migration.
 * Rejects any unknown flags or positional arguments rather than accidentally running live.
 */
export function parseMigrationArgs(argv = []) {
  let dryRun = false;
  for (const arg of argv) {
    if (arg === "--dry-run") {
      dryRun = true;
    } else {
      throw new Error(`Unknown migration argument: "${arg}". Allowed flags: --dry-run`);
    }
  }
  return { dryRun };
}

/**
 * Safely initializes quota counters for a single legacy ServiceRequest
 * from actual JobAttachment records if not yet initialized.
 * Atomic condition `attachmentQuotaInitialized: { $ne: true }` ensures
 * concurrent callers cannot overwrite or undercount.
 */
export async function ensureServiceRequestQuotaInitialized(
  requestId,
  { ServiceRequestModel = ServiceRequest, JobAttachmentModel = JobAttachment } = {}
) {
  const agg = await JobAttachmentModel.aggregate([
    { $match: { requestId } },
    {
      $group: {
        _id: "$requestId",
        count: { $sum: 1 },
        totalBytes: { $sum: "$sizeBytes" },
      },
    },
  ]);

  const count = agg[0]?.count || 0;
  const totalBytes = agg[0]?.totalBytes || 0;

  await ServiceRequestModel.findOneAndUpdate(
    { _id: requestId, attachmentQuotaInitialized: { $ne: true } },
    {
      $set: {
        attachmentCount: count,
        attachmentTotalBytes: totalBytes,
        attachmentQuotaInitialized: true,
      },
    },
    { new: true }
  );
}

/**
 * Idempotent bulk backfill for legacy ServiceRequest documents lacking
 * `attachmentQuotaInitialized: true`. Aggregates actual JobAttachment records
 * so existing attachments are never undercounted.
 * Supports `dryRun: true` (zero database writes).
 */
export async function backfillServiceRequestQuotas({
  dryRun = false,
  ServiceRequestModel = ServiceRequest,
  JobAttachmentModel = JobAttachment,
} = {}) {
  const uninitialized = await ServiceRequestModel.find({
    attachmentQuotaInitialized: { $ne: true },
  })
    .select("_id")
    .lean();

  const summary = {
    dryRun: Boolean(dryRun),
    scanned: uninitialized.length,
    eligible: uninitialized.length,
    updated: 0,
    initialized: 0, // backwards-compatible alias for updated
    skipped: 0,
    ambiguous: 0,
    failed: 0,
    proposedUpdates: [],
  };

  if (uninitialized.length === 0) {
    return summary;
  }

  const ids = uninitialized.map((d) => d._id);
  const agg = await JobAttachmentModel.aggregate([
    { $match: { requestId: { $in: ids } } },
    {
      $group: {
        _id: "$requestId",
        count: { $sum: 1 },
        totalBytes: { $sum: "$sizeBytes" },
      },
    },
  ]);

  const statsByReqId = new Map(
    agg.map((row) => [String(row._id), { count: row.count, totalBytes: row.totalBytes }])
  );

  for (const id of ids) {
    const stats = statsByReqId.get(String(id)) || { count: 0, totalBytes: 0 };

    if (dryRun) {
      summary.proposedUpdates.push({
        requestId: String(id),
        attachmentCount: stats.count,
        attachmentTotalBytes: stats.totalBytes,
      });
      continue;
    }

    try {
      const res = await ServiceRequestModel.updateOne(
        { _id: id, attachmentQuotaInitialized: { $ne: true } },
        {
          $set: {
            attachmentCount: stats.count,
            attachmentTotalBytes: stats.totalBytes,
            attachmentQuotaInitialized: true,
          },
        }
      );
      if (res.modifiedCount > 0) {
        summary.updated += 1;
        summary.initialized += 1;
      } else {
        summary.skipped += 1;
      }
    } catch (err) {
      summary.failed += 1;
      err.partialSummary = summary;
      throw err;
    }
  }

  return summary;
}

/**
 * Reconciles a ServiceRequest's attachment counters from actual JobAttachment rows.
 * Used for recovery after partial delete/cleanup failures.
 */
export async function reconcileServiceRequestQuota(
  requestId,
  { ServiceRequestModel = ServiceRequest, JobAttachmentModel = JobAttachment } = {}
) {
  const agg = await JobAttachmentModel.aggregate([
    { $match: { requestId } },
    {
      $group: {
        _id: "$requestId",
        count: { $sum: 1 },
        totalBytes: { $sum: "$sizeBytes" },
      },
    },
  ]);

  const count = agg[0]?.count || 0;
  const totalBytes = agg[0]?.totalBytes || 0;

  await ServiceRequestModel.updateOne(
    { _id: requestId },
    {
      $set: {
        attachmentCount: count,
        attachmentTotalBytes: totalBytes,
        attachmentQuotaInitialized: true,
      },
    }
  );

  return { count, totalBytes };
}

/**
 * Evaluates a legacy CompletionReport (missing `approvalStatus`) and all of its
 * EARNINGS_APPROVED / EARNINGS_REJECTED AuditLog events.
 * Returns `{ targetStatus, reasons }` where non-empty `reasons` means the record
 * is ambiguous and must be flagged for manual review rather than auto-resolved.
 */
export function classifyLegacyCompletionReport(doc, auditEvents = []) {
  const reasons = [];

  const hasApprovedEvent = auditEvents.some((e) => e.action === "EARNINGS_APPROVED");
  const hasRejectedEvent = auditEvents.some((e) => e.action === "EARNINGS_REJECTED");

  const hasPaymentFlag = Boolean(
    doc.paymentRecorded || (doc.paymentTrxId && String(doc.paymentTrxId).trim()) || doc.paymentRecordedAt
  );
  const adminApproved = Boolean(doc.adminApproved);
  const commissionRecorded = Boolean(doc.commissionRecorded);
  const hasApprovalFlag = adminApproved || commissionRecorded;
  const hasApprovedAt = Boolean(doc.approvedAt);
  const hasApprovedReason = Boolean(doc.approvedReason && String(doc.approvedReason).trim());

  if (hasApprovedEvent && hasRejectedEvent) {
    reasons.push(
      "Conflicting audit history: both EARNINGS_APPROVED and EARNINGS_REJECTED events exist"
    );
  }

  if (hasRejectedEvent && hasPaymentFlag) {
    reasons.push(
      "Contradictory state: EARNINGS_REJECTED audit event exists alongside paymentRecorded/payment metadata"
    );
  }

  if (hasRejectedEvent && hasApprovalFlag) {
    reasons.push(
      "Contradictory state: EARNINGS_REJECTED audit event exists alongside adminApproved/commissionRecorded"
    );
  }

  if (hasPaymentFlag && !hasApprovalFlag) {
    reasons.push(
      "Contradictory state: paymentRecorded/payment metadata exists without adminApproved or commissionRecorded"
    );
  }

  if (adminApproved !== commissionRecorded) {
    reasons.push(
      "Contradictory state: adminApproved and commissionRecorded flags disagree"
    );
  }

  if (hasApprovedEvent && !hasApprovalFlag) {
    reasons.push(
      "Contradictory state: EARNINGS_APPROVED audit event exists but adminApproved/commissionRecorded are false"
    );
  }

  if (doc.approvedAt && doc.paymentRecordedAt) {
    const approvedMs = new Date(doc.approvedAt).getTime();
    const paidMs = new Date(doc.paymentRecordedAt).getTime();
    if (Number.isFinite(approvedMs) && Number.isFinite(paidMs) && paidMs < approvedMs) {
      reasons.push("Contradictory timestamps: paymentRecordedAt precedes approvedAt");
    }
  }

  if (
    hasApprovedReason &&
    /reject/i.test(String(doc.approvedReason)) &&
    (hasApprovalFlag || hasPaymentFlag || hasApprovedEvent)
  ) {
    reasons.push(
      "Contradictory metadata: approvedReason indicates rejection while approval/payment flags or events exist"
    );
  }

  if (!hasApprovalFlag && !hasPaymentFlag && !hasApprovedEvent && !hasRejectedEvent) {
    if (hasApprovedReason || hasApprovedAt) {
      reasons.push("Non-empty approvedReason or approvedAt without approval flags or audit event");
    }
  }

  if (reasons.length > 0) {
    return { targetStatus: null, reasons };
  }

  if (hasRejectedEvent) {
    return { targetStatus: "rejected", reasons: [] };
  }

  if (hasApprovalFlag) {
    return { targetStatus: "approved", reasons: [] };
  }

  return { targetStatus: "pending", reasons: [] };
}

/**
 * Idempotent backfill for legacy CompletionReport documents missing `approvalStatus`.
 * Inspects payment flags, approval flags, timestamps, and ALL AuditLog history.
 * Never silently reinterprets ambiguous or conflicting records: returns them in
 * `ambiguousReports` with reportId and reasons for manual reconciliation.
 * Supports `dryRun: true` (zero database writes).
 */
export async function backfillCompletionReportApprovalStatus({
  dryRun = false,
  CompletionReportModel = CompletionReport,
  AuditLogModel = AuditLog,
} = {}) {
  const legacyReports = await CompletionReportModel.find({
    approvalStatus: { $exists: false },
    manualReviewRequired: { $ne: true },
  }).lean();

  const summary = {
    dryRun: Boolean(dryRun),
    scanned: legacyReports.length,
    eligible: 0,
    updated: 0,
    skipped: 0,
    ambiguous: 0,
    markedManualReview: 0,
    failed: 0,
    approved: 0,
    rejected: 0,
    pending: 0,
    proposedUpdates: [],
    proposedManualReviews: [],
    ambiguousReports: [],
  };

  for (const doc of legacyReports) {
    let auditEvents = [];
    if (typeof AuditLogModel.find === "function") {
      auditEvents = await AuditLogModel.find({
        entityType: "CompletionReport",
        entityId: String(doc._id),
        action: { $in: ["EARNINGS_APPROVED", "EARNINGS_REJECTED"] },
      })
        .sort({ createdAt: 1 })
        .lean();
    } else if (typeof AuditLogModel.findOne === "function") {
      const single = await AuditLogModel.findOne({
        entityType: "CompletionReport",
        entityId: String(doc._id),
        action: { $in: ["EARNINGS_APPROVED", "EARNINGS_REJECTED"] },
      })
        .sort({ createdAt: -1 })
        .lean();
      if (single) auditEvents = [single];
    }

    const { targetStatus, reasons } = classifyLegacyCompletionReport(doc, auditEvents);

    if (!targetStatus) {
      summary.ambiguous += 1;
      summary.ambiguousReports.push({
        reportId: String(doc._id),
        requestId: String(doc.requestId),
        reasons,
        approvedReason: doc.approvedReason || "",
        approvedAt: doc.approvedAt || null,
      });

      if (dryRun) {
        summary.proposedManualReviews.push({
          reportId: String(doc._id),
          requestId: String(doc.requestId),
          reasons,
        });
        continue;
      }

      try {
        const res = await CompletionReportModel.updateOne(
          {
            _id: doc._id,
            approvalStatus: { $exists: false },
            manualReviewRequired: { $ne: true },
          },
          {
            $set: {
              manualReviewRequired: true,
              manualReviewReasons: reasons,
            },
          }
        );
        if (res.modifiedCount > 0) {
          summary.markedManualReview += 1;
        } else {
          summary.skipped += 1;
        }
      } catch (err) {
        summary.failed += 1;
        err.partialSummary = summary;
        throw err;
      }
      continue;
    }

    summary.eligible += 1;

    if (dryRun) {
      summary[targetStatus] += 1;
      summary.proposedUpdates.push({
        reportId: String(doc._id),
        requestId: String(doc.requestId),
        proposedApprovalStatus: targetStatus,
      });
      continue;
    }

    try {
      const res = await CompletionReportModel.updateOne(
        { _id: doc._id, approvalStatus: { $exists: false } },
        { $set: { approvalStatus: targetStatus } }
      );
      if (res.modifiedCount > 0) {
        summary.updated += 1;
        summary[targetStatus] += 1;
      } else {
        summary.skipped += 1;
      }
    } catch (err) {
      summary.failed += 1;
      err.partialSummary = summary;
      throw err;
    }
  }

  return summary;
}

/**
 * Orchestrates all production readiness migration stages with partial-failure
 * progress tracking. Never swallows database errors; attaches `err.migrationContext`
 * containing `lastCompletedStage`, accumulated `progress`, and `partialStageSummary`.
 */
export async function runProdReadinessMigration({
  dryRun = false,
  ServiceRequestModel = ServiceRequest,
  JobAttachmentModel = JobAttachment,
  CompletionReportModel = CompletionReport,
  AuditLogModel = AuditLog,
} = {}) {
  let lastCompletedStage = "none";
  const progress = {
    quotaSummary: null,
    approvalSummary: null,
  };

  try {
    progress.quotaSummary = await backfillServiceRequestQuotas({
      dryRun,
      ServiceRequestModel,
      JobAttachmentModel,
    });
    lastCompletedStage = "backfill_service_request_quotas";

    progress.approvalSummary = await backfillCompletionReportApprovalStatus({
      dryRun,
      CompletionReportModel,
      AuditLogModel,
    });
    lastCompletedStage = "backfill_completion_report_approval_status";

    return {
      dryRun: Boolean(dryRun),
      lastCompletedStage,
      quotaSummary: progress.quotaSummary,
      approvalSummary: progress.approvalSummary,
    };
  } catch (err) {
    err.migrationContext = {
      dryRun: Boolean(dryRun),
      lastCompletedStage,
      progress,
      partialStageSummary: err.partialSummary || null,
    };
    throw err;
  }
}
