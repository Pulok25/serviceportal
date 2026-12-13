import mongoose from "mongoose";

export const ROLES = [
  "customer",
  "technician",
  "ac_manager",
  "generator_manager",
  "owner",
  "super_admin",
];

export const CATEGORIES = ["AC", "Generator"];
export const TECH_AVAILABILITIES = ["Available", "Busy", "Off"];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: "customer", index: true },
    phone: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },

    // Manager category scope (AC Manager or Generator Manager)
    categoryScope: {
      type: String,
      enum: [...CATEGORIES, null],
      default: null,
    },

    // Technician fields (FR-01, FR-71)
    techQualifications: {
      type: [{ type: String, enum: CATEGORIES }],
      default: [],
    },
    techAvailability: {
      type: String,
      enum: TECH_AVAILABILITIES,
      default: "Available",
    },
    profilePhotoKey: { type: String, default: "" },
    profilePhotoProvider: {
      type: String,
      enum: ["s3", "local_private", ""],
      default: "",
    },
    profilePhotoMimeType: { type: String, default: "" },

    // Account status & immediate revocation (FR-05, NFR-03)
    isActive: { type: Boolean, default: true, index: true },
    tokenVersion: { type: Number, default: 0 },

    // Legal Agreement & Privacy Policy acceptance (FR-74, FR-75)
    agreementAcceptedVersion: { type: String, default: null },
    agreementAcceptedAt: { type: Date, default: null },
    agreementAcceptedIp: { type: String, default: null },

    // Password reset OTP / Token (FR-06)
    resetOtp: { type: String, default: "", select: false },
    resetOtpExpiredAt: { type: Date, default: null },
    resetTokenHash: { type: String, default: "", select: false },
    resetTokenExpiresAt: { type: Date, default: null, select: false },
  },
  { timestamps: true }
);

userSchema.index(
  { role: 1 },
  {
    name: "unique_super_admin_role",
    unique: true,
    partialFilterExpression: { role: "super_admin" },
  }
);

const User = mongoose.models.User || mongoose.model("User", userSchema);
export default User;
