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
import { sendPasswordResetEmail } from "../services/emailService.js";
import { AppError } from "../utils/errors.js";

const SESSION_DURATION_MS = 8 * 60 * 60 * 1000; // 8 hours per Privacy Policy
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes per FR-06
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes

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

const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
});

const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(1, "Reset token is required"),
    password: z.string().min(8, "Password must be at least 8 characters").max(128),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

function getFrontendBaseUrl() {
  const firstOrigin = (process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")[0]
    .trim()
    .replace(/\/+$/, "");
  return firstOrigin || "http://localhost:5173";
}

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

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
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
    ...getCookieOptions(),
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
    res.clearCookie(COOKIE_NAME, getCookieOptions());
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

export async function forgotPassword(req, res, next) {
  try {
    const data = forgotPasswordSchema.parse(req.body);
    const user = await User.findOne({ email: data.email });

    if (user && user.isActive) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

      user.resetTokenHash = tokenHash;
      user.resetTokenExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
      await user.save();

      const resetUrl = `${getFrontendBaseUrl()}/reset-password?token=${rawToken}`;

      try {
        await sendPasswordResetEmail({
          to: user.email,
          name: user.name,
          resetUrl,
          expiresMinutes: 15,
        });

        await recordAudit({
          actorId: user._id,
          actorRole: user.role,
          action: "PASSWORD_RESET_REQUESTED",
          entityType: "User",
          entityId: user._id,
          ip: req.ip || "",
        });
      } catch (emailErr) {
        // Clear unused token if email delivery fails
        user.resetTokenHash = "";
        user.resetTokenExpiresAt = null;
        await user.save();
        console.error("Password reset email delivery failed:", {
          code: emailErr?.code,
          responseCode: emailErr?.responseCode,
          message: emailErr?.message || String(emailErr),
        });
        await recordAudit({
          actorId: user._id,
          actorRole: user.role,
          action: "PASSWORD_RESET_EMAIL_FAILED",
          entityType: "User",
          entityId: user._id,
          ip: req.ip || "",
        });
      }
    } else {
      console.log("[Auth] Forgot-password skipped (account not found or inactive)");
    }

    return res.json({
      success: true,
      message: "If an account with that email exists, a password reset link has been sent.",
    });
  } catch (err) {
    return next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const data = resetPasswordSchema.parse(req.body);
    const tokenHash = crypto.createHash("sha256").update(data.token).digest("hex");

    const user = await User.findOne({
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: { $gt: new Date() },
      isActive: true,
    }).select("+password +resetTokenHash +resetTokenExpiresAt");

    if (!user) {
      return next(new AppError("Invalid or expired password reset link", 400));
    }

    user.password = await bcrypt.hash(data.password, 10);
    user.resetTokenHash = "";
    user.resetTokenExpiresAt = null;
    user.tokenVersion += 1;
    await user.save();

    await Session.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    await LoginAttempt.deleteMany({ email: user.email });

    res.clearCookie(COOKIE_NAME, getCookieOptions());

    await recordAudit({
      actorId: user._id,
      actorRole: user.role,
      action: "PASSWORD_RESET_COMPLETED",
      entityType: "User",
      entityId: user._id,
      ip: req.ip || "",
    });

    return res.json({
      success: true,
      message: "Password has been reset successfully. Please sign in with your new password.",
    });
  } catch (err) {
    return next(err);
  }
}
