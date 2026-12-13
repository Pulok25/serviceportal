import multer from "multer";
import User from "../models/User.js";
import { getManagerCategoryFilter } from "../middleware/auth.js";
import {
  MAX_TECHNICIAN_PHOTO_BYTES,
  validateTechnicianPhotoFile,
  storePrivateTechnicianPhoto,
  sendPrivateTechnicianPhoto,
  deletePrivateAttachment,
} from "../services/storageService.js";
import { recordAudit } from "../services/auditService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";

const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_TECHNICIAN_PHOTO_BYTES,
    files: 1,
  },
});

export const technicianPhotoUploadMiddleware = (req, res, next) => {
  photoUpload.single("photo")(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return next(new AppError("Technician profile photo exceeds the 5 MB limit", 400));
      }
      return next(new AppError(err.message, 400));
    }
    if (err) return next(err);
    return next();
  });
};

export function serializeStaffUser(doc) {
  const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  const hasProfilePhoto = Boolean(obj.profilePhotoKey);
  delete obj.profilePhotoKey;
  delete obj.profilePhotoProvider;
  delete obj.profilePhotoMimeType;
  return {
    ...obj,
    hasProfilePhoto,
    profilePhotoUrl: hasProfilePhoto
      ? `/api/bookings/technicians/${obj._id || obj.id}/photo`
      : null,
  };
}

/**
 * Super Admin only: upload or replace a Technician's profile photo in private storage.
 */
export const uploadTechnicianPhoto = asyncHandler(async (req, res) => {
  if (req.user.role !== "super_admin") {
    throw new AppError("Forbidden: only Super Admin can update technician profile photos", 403);
  }

  const target = await User.findById(req.params.id).select(
    "role profilePhotoKey profilePhotoProvider profilePhotoMimeType"
  );
  if (!target) throw new AppError("Staff user not found", 404);
  if (target.role !== "technician") {
    throw new AppError("Profile photos are only supported for technician accounts", 400);
  }

  const meta = validateTechnicianPhotoFile(req.file);
  const stored = await storePrivateTechnicianPhoto({
    technicianId: target._id,
    file: req.file,
    extension: meta.extension,
    mimeType: meta.mimeType,
  });

  const previousKey = target.profilePhotoKey;
  const previousProvider = target.profilePhotoProvider;

  try {
    await User.updateOne(
      { _id: target._id, role: "technician" },
      {
        $set: {
          profilePhotoKey: stored.storageKey,
          profilePhotoProvider: stored.storageProvider,
          profilePhotoMimeType: meta.mimeType,
        },
      }
    );
  } catch (err) {
    await deletePrivateAttachment({
      storageKey: stored.storageKey,
      storageProvider: stored.storageProvider,
    }).catch(() => {});
    throw err;
  }

  // Safely clean up previous photo only if no other User record references that key
  if (previousKey && previousKey !== stored.storageKey) {
    try {
      const stillReferenced = await User.exists({
        _id: { $ne: target._id },
        profilePhotoKey: previousKey,
      });
      if (!stillReferenced) {
        await deletePrivateAttachment({
          storageKey: previousKey,
          storageProvider: previousProvider || "local_private",
        });
      }
    } catch (cleanupErr) {
      console.error(
        JSON.stringify({
          level: "error",
          event: "TECHNICIAN_PHOTO_CLEANUP_FAILED",
          technicianId: String(target._id),
          previousKey,
          error: cleanupErr?.message || String(cleanupErr),
        })
      );
    }
  }

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: "TECHNICIAN_PHOTO_UPDATED",
    entityType: "User",
    entityId: target._id.toString(),
    newValues: { mimeType: meta.mimeType, sizeBytes: req.file.size },
    ip: req.ip || "",
  });

  res.json({
    success: true,
    hasProfilePhoto: true,
    profilePhotoUrl: `/api/bookings/technicians/${target._id}/photo`,
  });
});

/**
 * Protected technician profile photo streaming.
 * Customers are blocked; technicians can only view their own photo;
 * managers (within category scope), owner, and super_admin can view technician photos.
 */
export const getTechnicianPhoto = asyncHandler(async (req, res) => {
  const role = req.user?.role;
  if (!["super_admin", "owner", "ac_manager", "generator_manager", "technician"].includes(role)) {
    throw new AppError("Forbidden: not authorized to access technician profile photos", 403);
  }

  if (role === "technician" && String(req.user._id) !== String(req.params.id)) {
    throw new AppError("Forbidden: technicians can only access their own profile photo", 403);
  }

  const target = await User.findOne({ _id: req.params.id, role: "technician" }).select(
    "profilePhotoKey profilePhotoProvider profilePhotoMimeType techQualifications"
  );
  if (!target || !target.profilePhotoKey) {
    throw new AppError("Technician profile photo not found", 404);
  }

  const scope = getManagerCategoryFilter(req.user);
  if (scope && !(target.techQualifications || []).includes(scope)) {
    throw new AppError("Forbidden: technician is outside your category scope", 403);
  }

  return sendPrivateTechnicianPhoto(res, target);
});
