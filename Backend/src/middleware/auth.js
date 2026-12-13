import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Session from "../models/Session.js";
import { AppError } from "../utils/errors.js";

export const COOKIE_NAME = "genacfix_token";

export async function authenticate(req, res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) {
      return next(new AppError("Authentication required", 401));
    }

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return next(new AppError("Invalid or expired session", 401));
    }

    const session = await Session.findOne({
      tokenId: payload.jti,
      userId: payload.sub,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      return next(new AppError("Session has expired or been logged out", 401));
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive || user.tokenVersion !== payload.tv) {
      return next(new AppError("Account is inactive or session revoked", 401));
    }
    if (payload.role && payload.role !== user.role) {
      return next(new AppError("Session role mismatch; please sign in again", 401));
    }

    req.user = user;
    req.session = session;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError("Authentication required", 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError("Forbidden: insufficient role permissions", 403));
    }
    return next();
  };
}

export const MANAGER_ROLES = ["ac_manager", "generator_manager"];

export function isManager(user) {
  return Boolean(user && MANAGER_ROLES.includes(user.role));
}

/**
 * Resolves the equipment category a manager is allowed to access.
 * Super Admin and Owner have access to all categories (returns null).
 */
export function getManagerCategoryFilter(user) {
  if (user.role === "super_admin" || user.role === "owner") return null;
  if (user.role === "ac_manager") return "AC";
  if (user.role === "generator_manager") return "Generator";
  return user.categoryScope || null;
}
