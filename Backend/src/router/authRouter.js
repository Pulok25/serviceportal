import { Router } from "express";
import {
  register,
  login,
  logout,
  me,
  acceptAgreement,
  updateProfile,
} from "../controllers/authController.js";
import { authenticate } from "../middleware/auth.js";
import { authRateLimiter } from "../middleware/rateLimit.js";

const authRouter = Router();

authRouter.post("/register", authRateLimiter, register);
authRouter.post("/login", authRateLimiter, login);
authRouter.post("/logout", authenticate, logout);
authRouter.get("/me", authenticate, me);
authRouter.post("/accept-agreement", authenticate, acceptAgreement);
authRouter.patch("/profile", authenticate, updateProfile);

export default authRouter;
