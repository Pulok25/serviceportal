import fs from "fs/promises";
import path from "path";
import { ListObjectsV2Command, DeleteObjectCommand } from "@aws-sdk/client-s3";
import JobAttachment from "../models/JobAttachment.js";
import { getS3Config, PRIVATE_LOCAL_ROOT } from "./storageService.js";

export const JOB_ATTACHMENT_KEY_REGEX =
  /^jobs\/[0-9a-f]{24}\/(before_inspection|after_repair)\//;

export const ORPHAN_GRACE_PERIOD_MS = 60 * 60 * 1000; // 1 hour
export const RECOVERY_QUERY_BATCH_SIZE = 500;

/**
 * Explicit, fail-closed CLI argument parser for orphan attachment recovery.
 * Defaults to dry-run (`confirmDelete: false`); requires `--confirm-delete` for deletion.
 */
export function parseRecoveryArgs(argv = []) {
  let confirmDelete = false;
  for (const arg of argv) {
    if (arg === "--confirm-delete") {
      confirmDelete = true;
    } else if (arg === "--dry-run") {
      confirmDelete = false;
    } else {
      throw new Error(
        `Unknown recovery argument: "${arg}". Allowed flags: --dry-run, --confirm-delete`
      );
    }
  }
  return { confirmDelete };
}

export function isEligibleJobAttachmentKey(key) {
  return typeof key === "string" && JOB_ATTACHMENT_KEY_REGEX.test(key);
}

async function listLocalJobObjects(rootDir = PRIVATE_LOCAL_ROOT) {
  const jobsRoot = path.join(rootDir, "jobs");
  const results = [];

  async function walk(dir) {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch (err) {
      if (err?.code === "ENOENT") return;
      throw err;
    }
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile()) {
        const stat = await fs.stat(fullPath);
        const relKey = path.relative(rootDir, fullPath).split(path.sep).join("/");
        results.push({ key: relKey, lastModified: stat.mtime, size: stat.size });
      }
    }
  }

  await walk(jobsRoot);
  return results;
}

async function listS3JobObjects(s3) {
  const results = [];
  let continuationToken;
  do {
    const resp = await s3.client.send(
      new ListObjectsV2Command({
        Bucket: s3.bucket,
        Prefix: "jobs/",
        ContinuationToken: continuationToken,
      })
    );
    for (const obj of resp.Contents || []) {
      results.push({
        key: obj.Key,
        lastModified: obj.LastModified,
        size: obj.Size,
      });
    }
    continuationToken = resp.IsTruncated ? resp.NextContinuationToken : undefined;
  } while (continuationToken);
  return results;
}

/**
 * Safely identifies and (only when `confirmDelete === true`) deletes orphaned
 * job attachment objects under `jobs/<24-hex-id>/(before_inspection|after_repair)/`
 * that are unreferenced in JobAttachment and older than the 1-hour grace period.
 */
export async function recoverOrphanAttachments({
  confirmDelete = false,
  nowMs = Date.now(),
  gracePeriodMs = ORPHAN_GRACE_PERIOD_MS,
  JobAttachmentModel = JobAttachment,
  listObjects,
  deleteObject,
  logger = console.log,
} = {}) {
  const s3 = !listObjects || !deleteObject ? getS3Config() : null;

  const listFn =
    listObjects ||
    (s3 ? () => listS3JobObjects(s3) : () => listLocalJobObjects(PRIVATE_LOCAL_ROOT));

  const deleteFn =
    deleteObject ||
    (s3
      ? async (key) => {
          await s3.client.send(
            new DeleteObjectCommand({ Bucket: s3.bucket, Key: key })
          );
        }
      : async (key) => {
          const normalized = path.normalize(key).replace(/^(\.\.(\/|\\|$))+/, "");
          const fullPath = path.resolve(PRIVATE_LOCAL_ROOT, normalized);
          if (!fullPath.startsWith(PRIVATE_LOCAL_ROOT + path.sep)) {
            throw new Error(`Invalid local storage key: ${key}`);
          }
          await fs.unlink(fullPath);
        });

  const allObjects = await listFn();

  const summary = {
    dryRun: !confirmDelete,
    inspected: allObjects.length,
    eligibleKeys: 0,
    skippedInvalidKey: 0,
    skippedGracePeriod: 0,
    skippedReferenced: 0,
    orphanCandidates: 0,
    deleted: 0,
    failed: 0,
    candidates: [],
  };

  const eligible = [];
  for (const obj of allObjects) {
    if (!isEligibleJobAttachmentKey(obj?.key)) {
      summary.skippedInvalidKey += 1;
      continue;
    }
    summary.eligibleKeys += 1;

    const lastModMs = obj.lastModified ? new Date(obj.lastModified).getTime() : NaN;
    if (!Number.isFinite(lastModMs) || nowMs - lastModMs < gracePeriodMs) {
      summary.skippedGracePeriod += 1;
      continue;
    }

    eligible.push(obj);
  }

  if (eligible.length === 0) {
    return summary;
  }

  const candidateKeys = eligible.map((o) => o.key);
  const referencedSet = new Set();
  for (let i = 0; i < candidateKeys.length; i += RECOVERY_QUERY_BATCH_SIZE) {
    const chunk = candidateKeys.slice(i, i + RECOVERY_QUERY_BATCH_SIZE);
    const referencedDocs = await JobAttachmentModel.find({
      storageKey: { $in: chunk },
    })
      .select("storageKey")
      .lean();
    for (const d of referencedDocs) {
      referencedSet.add(d.storageKey);
    }
  }

  for (const obj of eligible) {
    if (referencedSet.has(obj.key)) {
      summary.skippedReferenced += 1;
      continue;
    }

    summary.orphanCandidates += 1;
    let status = "dry_run_candidate";

    if (confirmDelete) {
      try {
        await deleteFn(obj.key);
        summary.deleted += 1;
        status = "deleted";
      } catch (err) {
        summary.failed += 1;
        status = "delete_failed";
        logger(
          JSON.stringify({
            level: "error",
            event: "ORPHAN_ATTACHMENT_RECOVERY_CANDIDATE",
            storageKey: obj.key,
            status,
            error: err?.message || String(err),
          })
        );
        summary.candidates.push({ key: obj.key, status, error: err?.message || String(err) });
        continue;
      }
    }

    logger(
      JSON.stringify({
        level: "info",
        event: "ORPHAN_ATTACHMENT_RECOVERY_CANDIDATE",
        storageKey: obj.key,
        lastModified: obj.lastModified,
        status,
      })
    );
    summary.candidates.push({ key: obj.key, status });
  }

  return summary;
}
