import multer from "multer";
import { z } from "zod";
import ServiceRequest from "../models/ServiceRequest.js";
import JobAttachment, { ATTACHMENT_STAGES } from "../models/JobAttachment.js";
import { getManagerCategoryFilter } from "../middleware/auth.js";
import {
  MAX_ATTACHMENTS_PER_JOB,
  MAX_ATTACHMENT_BYTES_PER_JOB,
  validateAttachmentFile,
  storePrivateAttachment,
  sendPrivateAttachment,
  deletePrivateAttachment,
} from "../services/storageService.js";
import { ensureServiceRequestQuotaInitialized } from "../services/migrationService.js";
import { recordAudit } from "../services/auditService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB (video limit)

// Job states in which the assigned technician may still add or remove evidence
const EDITABLE_STATUSES = ["Assigned", "Inspecting", "Inspection Report Submitted", "In Progress"];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 10,
  },
});

export const uploadMiddleware = (req, res, next) => {
  upload.array("files", 10)(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return next(new AppError("File exceeds maximum allowed size (50 MB)", 400));
      }
      if (err.code === "LIMIT_FILE_COUNT") {
        return next(new AppError("Maximum 10 files per upload request", 400));
      }
      return next(new AppError(err.message, 400));
    }
    if (err) return next(err);
    return next();
  });
};

/**
 * Pure RBAC check for reading attachments on a given ServiceRequest.
 */
export function canUserAccessJobAttachments(user, sr) {
  if (!user || !sr) return false;
  if (user.role === "super_admin" || user.role === "owner") return true;
  if (user.role === "customer") {
    return sr.customerId && String(sr.customerId) === String(user._id);
  }
  if (user.role === "technician") {
    return sr.assignedTechnicianId && String(sr.assignedTechnicianId) === String(user._id);
  }
  const scope = getManagerCategoryFilter(user);
  if (scope) {
    return sr.category === scope;
  }
  return false;
}

function serializeAttachment(att) {
  return {
    id: att._id,
    requestId: att.requestId,
    uploaderId: att.uploaderId,
    stage: att.stage,
    category: att.category,
    originalFilename: att.originalFilename,
    mimeType: att.mimeType,
    extension: att.extension,
    sizeBytes: att.sizeBytes,
    description: att.description || "",
    uploadedAt: att.uploadedAt || att.createdAt,
    contentUrl: `/api/bookings/${att.requestId}/attachments/${att._id}/content`,
  };
}

export const listJobAttachments = asyncHandler(async (req, res) => {
  const sr = await ServiceRequest.findById(req.params.id).select(
    "customerId assignedTechnicianId category beforeInspectionNotes finalCondition"
  );
  if (!sr) throw new AppError("Service request not found", 404);
  if (!canUserAccessJobAttachments(req.user, sr)) {
    throw new AppError("Forbidden: not authorized to access attachments for this job", 403);
  }

  const attachments = await JobAttachment.find({ requestId: sr._id })
    .sort({ uploadedAt: 1 })
    .lean();

  res.json({
    success: true,
    beforeInspectionNotes: sr.beforeInspectionNotes || "",
    finalCondition: sr.finalCondition || "",
    attachments: attachments.map(serializeAttachment),
  });
});

export const uploadJobAttachments = asyncHandler(async (req, res) => {
  const { stage, description } = z
    .object({
      stage: z.enum(ATTACHMENT_STAGES),
      description: z.string().trim().max(1000).optional(),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findById(req.params.id);
  if (!sr) throw new AppError("Service request not found", 404);

  if (
    req.user.role !== "technician" ||
    !sr.assignedTechnicianId ||
    String(sr.assignedTechnicianId) !== String(req.user._id)
  ) {
    throw new AppError("Forbidden: only the assigned technician can upload job attachments", 403);
  }

  if (!EDITABLE_STATUSES.includes(sr.status)) {
    throw new AppError(
      "Attachments can only be uploaded while the job is Assigned, Inspecting, or In Progress",
      400
    );
  }

  const files = req.files || [];
  if (files.length === 0) {
    throw new AppError("At least one file is required", 400);
  }

  // Validate all files (including magic bytes) up-front before reserving quota or writing any object
  const validated = files.map((file) => ({
    file,
    meta: validateAttachmentFile(file),
  }));

  const batchCount = validated.length;
  const batchBytes = validated.reduce((sum, item) => sum + item.file.size, 0);

  // Safely initialize legacy ServiceRequest quota counters from actual JobAttachment rows
  if (sr.attachmentQuotaInitialized !== true) {
    await ensureServiceRequestQuotaInitialized(sr._id);
  }

  // Atomic per-job quota reservation requires attachmentQuotaInitialized: true
  // so uploads cannot race with an uninitialized legacy document
  const reserved = await ServiceRequest.findOneAndUpdate(
    {
      _id: sr._id,
      assignedTechnicianId: req.user._id,
      status: { $in: EDITABLE_STATUSES },
      attachmentQuotaInitialized: true,
      attachmentCount: { $lte: MAX_ATTACHMENTS_PER_JOB - batchCount },
      attachmentTotalBytes: { $lte: MAX_ATTACHMENT_BYTES_PER_JOB - batchBytes },
    },
    {
      $inc: {
        attachmentCount: batchCount,
        attachmentTotalBytes: batchBytes,
      },
    },
    { new: true }
  );

  if (!reserved) {
    const maxMb = Math.round(MAX_ATTACHMENT_BYTES_PER_JOB / (1024 * 1024));
    throw new AppError(
      `Job attachment quota exceeded (limit: ${MAX_ATTACHMENTS_PER_JOB} files and ${maxMb} MB cumulative per job)`,
      400
    );
  }

  const uploadedObjects = [];
  const created = [];

  try {
    for (const { file, meta } of validated) {
      const stored = await storePrivateAttachment({
        requestId: sr._id,
        stage,
        file,
        extension: meta.extension,
        mimeType: meta.mimeType,
      });
      uploadedObjects.push(stored);

      const doc = await JobAttachment.create({
        requestId: sr._id,
        uploaderId: req.user._id,
        stage,
        category: meta.category,
        originalFilename: meta.safeFilename,
        storageKey: stored.storageKey,
        storageProvider: stored.storageProvider,
        mimeType: meta.mimeType,
        extension: meta.extension,
        sizeBytes: file.size,
        description: description || "",
        uploadedAt: new Date(),
      });
      created.push(doc);
    }

    if (description) {
      if (stage === "before_inspection") {
        reserved.beforeInspectionNotes = description;
      } else if (stage === "after_repair") {
        reserved.finalCondition = description;
      }
      await reserved.save();
    }
  } catch (err) {
    // Compensate on partial failure: release reserved quota, delete DB rows, and delete uploaded objects
    const cleanupTasks = [
      {
        kind: "quota_release",
        targetId: String(sr._id),
        promise: ServiceRequest.updateOne(
          { _id: sr._id },
          { $inc: { attachmentCount: -batchCount, attachmentTotalBytes: -batchBytes } }
        ),
      },
      ...created.map((doc) => ({
        kind: "db_attachment_delete",
        targetId: String(doc._id),
        promise: doc.deleteOne(),
      })),
      ...uploadedObjects.map((obj) => ({
        kind: "object_delete",
        targetId: obj.storageKey,
        promise: deletePrivateAttachment(obj),
      })),
    ];

    const results = await Promise.allSettled(cleanupTasks.map((t) => t.promise));
    results.forEach((res, idx) => {
      if (res.status === "rejected") {
        const task = cleanupTasks[idx];
        console.error(
          JSON.stringify({
            level: "error",
            event: "ATTACHMENT_CLEANUP_FAILED",
            requestId: String(sr._id),
            cleanupKind: task.kind,
            targetId: task.targetId,
            error: res.reason?.message || String(res.reason),
          })
        );
      }
    });

    throw err;
  }

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: "JOB_ATTACHMENTS_UPLOADED",
    entityType: "ServiceRequest",
    entityId: sr._id.toString(),
    newValues: {
      stage,
      count: created.length,
      categories: created.map((c) => c.category),
    },
    ip: req.ip || "",
  });

  res.status(201).json({
    success: true,
    attachments: created.map(serializeAttachment),
  });
});

export const updateJobStageNotes = asyncHandler(async (req, res) => {
  const { stage, description } = z
    .object({
      stage: z.enum(ATTACHMENT_STAGES),
      description: z.string().trim().min(1, "Description is required").max(2000),
    })
    .parse(req.body);

  const sr = await ServiceRequest.findById(req.params.id);
  if (!sr) throw new AppError("Service request not found", 404);

  if (
    req.user.role !== "technician" ||
    !sr.assignedTechnicianId ||
    String(sr.assignedTechnicianId) !== String(req.user._id)
  ) {
    throw new AppError("Forbidden: only the assigned technician can update stage notes", 403);
  }

  if (stage === "before_inspection") {
    sr.beforeInspectionNotes = description;
  } else {
    sr.finalCondition = description;
  }
  await sr.save();

  res.json({
    success: true,
    beforeInspectionNotes: sr.beforeInspectionNotes,
    finalCondition: sr.finalCondition,
  });
});

export const getJobAttachmentContent = asyncHandler(async (req, res) => {
  const sr = await ServiceRequest.findById(req.params.id).select(
    "customerId assignedTechnicianId category"
  );
  if (!sr) throw new AppError("Service request not found", 404);
  if (!canUserAccessJobAttachments(req.user, sr)) {
    throw new AppError("Forbidden: not authorized to access this attachment", 403);
  }

  const attachment = await JobAttachment.findOne({
    _id: req.params.attachmentId,
    requestId: sr._id,
  });
  if (!attachment) throw new AppError("Attachment not found", 404);

  const { download } = z
    .object({ download: z.enum(["0", "1"]).optional() })
    .parse(req.query);

  return sendPrivateAttachment(res, attachment, {
    download: download === "1",
    rangeHeader: req.headers.range || "",
  });
});

export const deleteJobAttachment = asyncHandler(async (req, res) => {
  const sr = await ServiceRequest.findById(req.params.id);
  if (!sr) throw new AppError("Service request not found", 404);

  const isAssignedTech =
    req.user.role === "technician" &&
    sr.assignedTechnicianId &&
    String(sr.assignedTechnicianId) === String(req.user._id);

  if (!isAssignedTech && req.user.role !== "super_admin") {
    throw new AppError("Forbidden: not authorized to delete this attachment", 403);
  }

  if (
    isAssignedTech &&
    !EDITABLE_STATUSES.includes(sr.status)
  ) {
    throw new AppError("Cannot delete attachments after job completion", 400);
  }

  const attachment = await JobAttachment.findOneAndDelete({
    _id: req.params.attachmentId,
    requestId: sr._id,
  });
  if (!attachment) throw new AppError("Attachment not found", 404);

  // Execute quota decrement and object storage deletion independently so neither failure skips the other
  let quotaAdjusted = true;
  let objectDeleted = true;

  try {
    await ServiceRequest.updateOne(
      { _id: sr._id, attachmentCount: { $gte: 1 }, attachmentTotalBytes: { $gte: attachment.sizeBytes } },
      { $inc: { attachmentCount: -1, attachmentTotalBytes: -attachment.sizeBytes } }
    );
  } catch (err) {
    quotaAdjusted = false;
    console.error(
      JSON.stringify({
        level: "error",
        event: "ATTACHMENT_QUOTA_DECREMENT_FAILED",
        requestId: String(sr._id),
        attachmentId: String(attachment._id),
        sizeBytes: attachment.sizeBytes,
        error: err?.message || String(err),
      })
    );
  }

  try {
    await deletePrivateAttachment(attachment);
  } catch (err) {
    objectDeleted = false;
    console.error(
      JSON.stringify({
        level: "error",
        event: "ATTACHMENT_OBJECT_DELETE_FAILED",
        requestId: String(sr._id),
        attachmentId: String(attachment._id),
        storageKey: attachment.storageKey,
        error: err?.message || String(err),
      })
    );
  }

  res.json({ success: true, quotaAdjusted, objectDeleted });
});
