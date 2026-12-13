import { Router } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import User, { CATEGORIES } from "../models/User.js";
import Session from "../models/Session.js";
import AuditLog from "../models/AuditLog.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { authRateLimiter } from "../middleware/rateLimit.js";
import { getSystemSettings } from "../services/settingsService.js";
import { recordAudit } from "../services/auditService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";
import {
  technicianPhotoUploadMiddleware,
  uploadTechnicianPhoto,
  serializeStaffUser,
} from "../controllers/technicianPhotoController.js";

const adminRouter = Router();

// Public check for whether the one-time Super Admin setup has been completed
adminRouter.get(
  "/setup-status",
  asyncHandler(async (_req, res) => {
    const existingSuperAdmin = await User.exists({ role: "super_admin" });
    res.json({ success: true, initialized: Boolean(existingSuperAdmin) });
  })
);

// One-time setup for the first Super Admin (FR-01)
function isValidSetupKey(providedKey, expectedKey) {
  if (!providedKey || !expectedKey) return false;
  const a = Buffer.from(String(providedKey), "utf8");
  const b = Buffer.from(String(expectedKey), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

adminRouter.post(
  "/setup-super-admin",
  authRateLimiter,
  asyncHandler(async (req, res) => {
    const existingSuperAdmin = await User.exists({ role: "super_admin" });
    if (existingSuperAdmin) {
      throw new AppError("Super Admin is already initialized", 403);
    }

    const expectedSetupKey = process.env.SUPER_ADMIN_SETUP_KEY;
    if (!expectedSetupKey) {
      throw new AppError(
        "Super Admin setup is disabled until SUPER_ADMIN_SETUP_KEY is configured",
        503
      );
    }

    const data = z
      .object({
        name: z.string().trim().min(2).max(120),
        email: z.string().trim().email().toLowerCase(),
        password: z.string().min(8).max(128),
        phone: z.string().trim().min(7).max(25).optional().or(z.literal("")),
        setupKey: z.string().min(1, "Setup key is required").optional(),
      })
      .parse(req.body);

    const providedKey = data.setupKey || req.get("x-setup-key");
    if (!isValidSetupKey(providedKey, expectedSetupKey)) {
      throw new AppError("Invalid Super Admin setup key", 403);
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);
    let admin;
    try {
      admin = await User.create({
        name: data.name,
        email: data.email,
        password: hashedPassword,
        phone: data.phone || "",
        role: "super_admin",
        isActive: true,
      });
    } catch (err) {
      if (err?.code === 11000 && err?.keyPattern?.role) {
        throw new AppError("Super Admin is already initialized", 403);
      }
      throw err;
    }

    await recordAudit({
      actorId: admin._id,
      actorRole: "super_admin",
      action: "SUPER_ADMIN_INITIALIZED",
      entityType: "User",
      entityId: admin._id,
      newValues: { email: admin.email },
      ip: req.ip || "",
    });

    res.status(201).json({
      success: true,
      message: "Super Admin account created",
      user: { id: admin._id, name: admin.name, email: admin.email, role: admin.role },
    });
  })
);

adminRouter.use(authenticate, authorizeRoles("super_admin"));

adminRouter.get(
  "/staff",
  asyncHandler(async (_req, res) => {
    const staff = await User.find({
      role: { $in: ["ac_manager", "generator_manager", "technician", "owner", "super_admin"] },
    })
      .select("-password -resetOtp")
      .sort({ createdAt: -1 });
    res.json({ success: true, staff: staff.map(serializeStaffUser) });
  })
);

adminRouter.post(
  "/staff/:id/photo",
  technicianPhotoUploadMiddleware,
  uploadTechnicianPhoto
);

adminRouter.post(
  "/staff",
  asyncHandler(async (req, res) => {
    const data = z
      .object({
        name: z.string().trim().min(2).max(120),
        email: z.string().trim().email().toLowerCase(),
        password: z.string().min(8).max(128),
        phone: z.string().trim().min(7).max(25),
        role: z.enum(["ac_manager", "generator_manager", "technician", "owner"]),
        techQualifications: z.array(z.enum(CATEGORIES)).optional(),
      })
      .refine(
        (d) =>
          d.role !== "technician" ||
          (Array.isArray(d.techQualifications) && d.techQualifications.length > 0),
        {
          message: "Technicians must have at least one qualification (AC or Generator)",
          path: ["techQualifications"],
        }
      )
      .parse(req.body);

    const exists = await User.findOne({ email: data.email });
    if (exists) throw new AppError("Email already registered", 409);

    const hashedPassword = await bcrypt.hash(data.password, 10);
    const categoryScope =
      data.role === "ac_manager"
        ? "AC"
        : data.role === "generator_manager"
        ? "Generator"
        : null;

    const user = await User.create({
      name: data.name,
      email: data.email,
      password: hashedPassword,
      phone: data.phone,
      role: data.role,
      categoryScope,
      techQualifications: data.role === "technician" ? data.techQualifications : [],
      techAvailability: "Available",
      isActive: true,
    });

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "STAFF_CREATED",
      entityType: "User",
      entityId: user._id,
      newValues: { role: user.role, categoryScope, techQualifications: user.techQualifications },
      ip: req.ip || "",
    });

    res.status(201).json({
      success: true,
      staff: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        categoryScope: user.categoryScope,
        techQualifications: user.techQualifications,
        isActive: user.isActive,
      },
    });
  })
);

adminRouter.patch(
  "/staff/:id/status",
  asyncHandler(async (req, res) => {
    const { isActive } = z.object({ isActive: z.boolean() }).parse(req.body);
    const target = await User.findById(req.params.id);
    if (!target) throw new AppError("Staff user not found", 404);

    const oldActive = target.isActive;
    target.isActive = isActive;
    if (!isActive) {
      target.tokenVersion += 1;
      await Session.updateMany(
        { userId: target._id, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }
    await target.save();

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: isActive ? "STAFF_ACTIVATED" : "STAFF_DEACTIVATED",
      entityType: "User",
      entityId: target._id,
      oldValues: { isActive: oldActive },
      newValues: { isActive },
      ip: req.ip || "",
    });

    res.json({ success: true, isActive: target.isActive });
  })
);

adminRouter.get(
  "/settings",
  asyncHandler(async (_req, res) => {
    const settings = await getSystemSettings();
    res.json({ success: true, settings });
  })
);

adminRouter.patch(
  "/settings",
  asyncHandler(async (req, res) => {
    const data = z
      .object({
        operatorName: z.string().trim().min(1).optional(),
        companyCancelRefundDays: z.number().int().min(1).max(90).optional(),
        scheduledVisitFee: z.number().min(0).optional(),
        emergencyVisitFee: z.number().min(0).optional(),
        headTechnicianCharge: z.number().min(0).optional(),
        labourCharge: z.number().min(0).optional(),
        emergencyStartHour: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        emergencyEndHour: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        paymentNumber: z.string().trim().optional(),
        whatsappNumber: z.string().trim().optional(),
        vatRate: z.number().min(0).max(100).nullable().optional(),
        agreementVersion: z.string().trim().min(1).optional(),
        privacyVersion: z.string().trim().min(1).optional(),
      })
      .parse(req.body);

    const settings = await getSystemSettings();
    const oldValues = settings.toObject();
    Object.assign(settings, data);
    await settings.save();

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "SETTINGS_UPDATED",
      entityType: "SystemSettings",
      entityId: settings._id,
      oldValues,
      newValues: data,
      ip: req.ip || "",
    });

    res.json({ success: true, settings });
  })
);

adminRouter.get(
  "/audit-logs",
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const logs = await AuditLog.find()
      .populate("actorId", "name email role")
      .sort({ createdAt: -1 })
      .limit(limit);
    res.json({ success: true, logs });
  })
);

export default adminRouter;
