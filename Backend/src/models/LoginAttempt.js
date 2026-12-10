import mongoose from "mongoose";

// Tracks failed login attempts per (ip, email) per FR-06:
// Block for 15 minutes after 5 failed attempts from the same IP for the same account.
const loginAttemptSchema = new mongoose.Schema({
  ip: { type: String, required: true },
  email: { type: String, required: true, lowercase: true },
  count: { type: Number, default: 0 },
  blockedUntil: { type: Date, default: null },
  lastAttemptAt: { type: Date, default: Date.now },
});

loginAttemptSchema.index({ ip: 1, email: 1 }, { unique: true });

const LoginAttempt =
  mongoose.models.LoginAttempt ||
  mongoose.model("LoginAttempt", loginAttemptSchema);
export default LoginAttempt;
