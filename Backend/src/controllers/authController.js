import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import User from "../models/User.js";
import Session from "../models/Session.js";
import LoginAttempt from "../models/LoginAttempt.js";
import { COOKIE_NAME } from "../middleware/auth.js";
import { getSystemSettings } from "../services/settingsService.js";
import { recordAudit } from "../services/auditService.js";
import { AppError } from "../utils/errors.js";

const SESSION_DURATION_MS = 8 * 60 * 60 * 1000; // 8 hours per Privacy Policy
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes per FR-06

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  phone: z.string().trim().min(7, "Valid mobile number is required").max(25),
  address: z.string().trim().min(5, "Service address is required").max(300),
  acceptAgreement: z.literal(true, {
    errorMap: () => ({
      message: "You must accept the Customer Agreement and Privacy Policy",
    }),
  }),
});

const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(7).max(25).optional(),
  address: z.string().trim().min(5).max(300).optional(),
});

function sanitizeUser(user, settings) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    address: user.address,
    categoryScope: user.categoryScope,
    techQualifications: user.techQualifications,
    techAvailability: user.techAvailability,
    isActive: user.isActive,
    agreementAcceptedVersion: user.agreementAcceptedVersion,
    requiresAgreementReacceptance:
      user.role === "customer" &&
      settings &&
      user.agreementAcceptedVersion !== settings.agreementVersion,
  };
}

async function issueSessionCookie(res, user, req) {
  const tokenId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await Session.create({
    userId: user._id,
    tokenId,
    expiresAt,
    ip: req.ip || "",
    userAgent: req.get("user-agent") || "",
  });

  const token = jwt.sign(
    { sub: user._id.toString(), jti: tokenId, tv: user.tokenVersion, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "8h" }
  );

  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: SESSION_DURATION_MS,
  });
}

export async function register(req, res, next) {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email });
    if (existing) {
      return next(new AppError("An account with this email already exists", 409));
    }

    const settings = await getSystemSettings();
    const hashedPassword = await bcrypt.hash(data.password, 10);

    const user = await User.create({
      name: data.name,
      email: data.email,
      password: hashedPassword,
      role: "customer",
      phone: data.phone,
      address: data.address,
      agreementAcceptedVersion: settings.agreementVersion,
      agreementAcceptedAt: new Date(),
      agreementAcceptedIp: req.ip || "",
    });

    await issueSessionCookie(res, user, req);
    await recordAudit({
      actorId: user._id,
      actorRole: user.role,
      action: "CUSTOMER_REGISTERED",
      entityType: "User",
      entityId: user._id,
      newValues: { email: user.email, agreementVersion: settings.agreementVersion },
      ip: req.ip || "",
    });

    return res.status(201).json({
      success: true,
      user: sanitizeUser(user, settings),
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const data = loginSchema.parse(req.body);
    const ip = req.ip || "unknown";

    let attempt = await LoginAttempt.findOne({ ip, email: data.email });
    if (attempt?.blockedUntil && attempt.blockedUntil > new Date()) {
      return next(
        new AppError(
          "Too many failed login attempts. Please try again after 15 minutes.",
          429
        )
      );
    }

    const user = await User.findOne({ email: data.email }).select("+password");
    const isMatch = user ? await bcrypt.compare(data.password, user.password) : false;

    if (!user || !isMatch) {
      if (!attempt) {
        attempt = new LoginAttempt({ ip, email: data.email, count: 0 });
      }
      // Reset counter if previous lockout expired
      if (attempt.blockedUntil && attempt.blockedUntil <= new Date()) {
        attempt.count = 0;
        attempt.blockedUntil = null;
      }
      attempt.count += 1;
      attempt.lastAttemptAt = new Date();
      if (attempt.count >= MAX_FAILED_ATTEMPTS) {
        attempt.blockedUntil = new Date(Date.now() + LOCKOUT_MS);
      }
      await attempt.save();
      return next(new AppError("Invalid email or password", 401));
    }

    if (!user.isActive) {
      return next(new AppError("Your account has been deactivated", 403));
    }

    if (attempt) {
      await LoginAttempt.deleteOne({ _id: attempt._id });
    }

    const settings = await getSystemSettings();
    await issueSessionCookie(res, user, req);

    return res.json({
      success: true,
      user: sanitizeUser(user, settings),
    });
  } catch (err) {
    return next(err);
  }
}

export async function logout(req, res, next) {
  try {
    if (req.session) {
      req.session.revokedAt = new Date();
      await req.session.save();
    }
    res.clearCookie(COOKIE_NAME, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    });
    return res.json({ success: true, message: "Logged out successfully" });
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res, next) {
  try {
    const settings = await getSystemSettings();
    return res.json({
      success: true,
      user: sanitizeUser(req.user, settings),
    });
  } catch (err) {
    return next(err);
  }
}

export async function acceptAgreement(req, res, next) {
  try {
    const settings = await getSystemSettings();
    req.user.agreementAcceptedVersion = settings.agreementVersion;
    req.user.agreementAcceptedAt = new Date();
    req.user.agreementAcceptedIp = req.ip || "";
    await req.user.save();

    await recordAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "AGREEMENT_ACCEPTED",
      entityType: "User",
      entityId: req.user._id,
      newValues: { version: settings.agreementVersion },
      ip: req.ip || "",
    });

    return res.json({
      success: true,
      user: sanitizeUser(req.user, settings),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const data = updateProfileSchema.parse(req.body);
    if (data.name !== undefined) req.user.name = data.name;
    if (data.phone !== undefined) req.user.phone = data.phone;
    if (data.address !== undefined) req.user.address = data.address;
    await req.user.save();

    const settings = await getSystemSettings();
    return res.json({
      success: true,
      user: sanitizeUser(req.user, settings),
    });
  } catch (err) {
    return next(err);
  }
}
