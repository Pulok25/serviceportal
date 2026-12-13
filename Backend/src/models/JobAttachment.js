import mongoose from "mongoose";

export const ATTACHMENT_STAGES = ["before_inspection", "after_repair"];
export const ATTACHMENT_CATEGORIES = ["image", "video", "document"];

const jobAttachmentSchema = new mongoose.Schema(
  {
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceRequest",
      required: true,
      index: true,
    },
    uploaderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    stage: {
      type: String,
      enum: ATTACHMENT_STAGES,
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: ATTACHMENT_CATEGORIES,
      required: true,
    },
    originalFilename: { type: String, required: true, trim: true, maxlength: 255 },
    storageKey: { type: String, required: true, unique: true },
    storageProvider: {
      type: String,
      enum: ["s3", "local_private"],
      required: true,
    },
    mimeType: { type: String, required: true, trim: true },
    extension: { type: String, required: true, trim: true, lowercase: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    uploadedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

jobAttachmentSchema.index({ requestId: 1, stage: 1, uploadedAt: 1 });

const JobAttachment =
  mongoose.models.JobAttachment ||
  mongoose.model("JobAttachment", jobAttachmentSchema);

export default JobAttachment;
