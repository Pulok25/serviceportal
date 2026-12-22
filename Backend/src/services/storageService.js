import crypto from "crypto";
import fs from "fs/promises";
import { createReadStream } from "fs";
import { pipeline } from "stream";
import path from "path";
import { fileURLToPath } from "url";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { AppError } from "../utils/errors.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PRIVATE_LOCAL_ROOT = path.resolve(__dirname, "../../storage/private_attachments");

export const MAX_ATTACHMENTS_PER_JOB = Number(process.env.MAX_ATTACHMENTS_PER_JOB) || 20;
export const MAX_ATTACHMENT_BYTES_PER_JOB =
  Number(process.env.MAX_ATTACHMENT_BYTES_PER_JOB) || 150 * 1024 * 1024; // 150 MB

export const MAX_FILE_SIZE_BYTES = {
  image: 10 * 1024 * 1024, // 10 MB
  video: 50 * 1024 * 1024, // 50 MB
  document: 15 * 1024 * 1024, // 15 MB
};

export const MAX_TECHNICIAN_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_TECHNICIAN_PHOTO_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const ALLOWED_MIME_MAP = {
  "image/jpeg": { category: "image", extensions: [".jpg", ".jpeg"] },
  "image/png": { category: "image", extensions: [".png"] },
  "image/webp": { category: "image", extensions: [".webp"] },
  "video/mp4": { category: "video", extensions: [".mp4"] },
  "video/webm": { category: "video", extensions: [".webm"] },
  "video/quicktime": { category: "video", extensions: [".mov"] },
  "application/pdf": { category: "document", extensions: [".pdf"] },
};

const MP4_BRANDS = new Set([
  "isom",
  "iso2",
  "iso3",
  "iso4",
  "iso5",
  "iso6",
  "mp41",
  "mp42",
  "avc1",
  "hvc1",
  "M4V ",
  "mmp4",
  "3gp4",
  "3gp5",
  "3g2a",
  "f4v ",
  "dash",
]);

/**
 * Inspects binary magic bytes in file.buffer and returns the detected MIME type,
 * or null if unknown/malformed/truncated.
 * Note on ISO BMFF (MP4/MOV): checks the `ftyp` box and major/compatible brands
 * so `qt  ` maps to video/quicktime and MP4 brands map to video/mp4, while
 * non-video ISO BMFF images (e.g. heic, mif1, avif) are rejected.
 */
export function detectFileSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return null;

  // JPEG: FF D8 FF (minimum valid header >= 3 bytes)
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  // PDF: %PDF-
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return "application/pdf";
  }

  // WebM / EBML: 1A 45 DF A3
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    return "video/webm";
  }

  // ISO BMFF (MP4 / MOV): [4-byte size][ftyp][4-byte majorBrand][4-byte minorVersion][compatibleBrands...]
  if (buffer.length >= 12 && buffer.subarray(4, 8).toString("ascii") === "ftyp") {
    const boxSize = buffer.readUInt32BE(0);
    if (boxSize < 12 || boxSize > buffer.length) return null;

    const majorBrand = buffer.subarray(8, 12).toString("ascii");
    if (["heic", "heix", "hevc", "hevx", "mif1", "msf1", "avif", "avis"].includes(majorBrand)) {
      return null;
    }
    const brands = [majorBrand];
    for (let offset = 16; offset + 4 <= Math.min(boxSize, 64); offset += 4) {
      brands.push(buffer.subarray(offset, offset + 4).toString("ascii"));
    }

    if (majorBrand === "qt  ") return "video/quicktime";
    if (brands.some((b) => MP4_BRANDS.has(b))) return "video/mp4";
    if (brands.includes("qt  ")) return "video/quicktime";
  }

  return null;
}

/**
 * Validates file MIME type, extension consistency, per-category size limit,
 * and actual binary magic-byte signature in file.buffer.
 * Returns { category, extension, safeFilename, mimeType }.
 */
export function validateAttachmentFile(file) {
  if (!file || !file.buffer || !file.originalname || !file.mimetype) {
    throw new AppError("Attachment file is required", 400);
  }

  const mimeType = String(file.mimetype).toLowerCase().trim();
  const rule = ALLOWED_MIME_MAP[mimeType];
  if (!rule) {
    throw new AppError(
      `Unsupported file type: ${mimeType}. Allowed: JPEG, PNG, WebP, MP4, WebM, MOV, PDF`,
      400
    );
  }

  const baseName = path.basename(String(file.originalname)).replace(/[^\w.\- ()]/g, "_");
  const ext = path.extname(baseName).toLowerCase();
  if (!ext || !rule.extensions.includes(ext)) {
    throw new AppError(
      `File extension "${ext || "(none)"}" does not match MIME type ${mimeType}`,
      400
    );
  }

  const maxSize = MAX_FILE_SIZE_BYTES[rule.category];
  if (!Number.isFinite(file.size) || file.size <= 0 || file.buffer.length === 0) {
    throw new AppError("Uploaded file is empty", 400);
  }
  if (file.size > maxSize) {
    const maxMb = Math.round(maxSize / (1024 * 1024));
    throw new AppError(
      `${rule.category} file exceeds the ${maxMb} MB limit`,
      400
    );
  }

  const detectedMime = detectFileSignature(file.buffer);
  if (!detectedMime) {
    throw new AppError(
      "File content does not match a valid supported binary signature (corrupted, truncated, or disallowed format)",
      400
    );
  }
  if (detectedMime !== mimeType) {
    throw new AppError(
      `File signature (${detectedMime}) does not match declared MIME type (${mimeType})`,
      400
    );
  }

  return {
    category: rule.category,
    extension: ext,
    safeFilename: baseName.slice(0, 255),
    mimeType,
  };
}

export function validateTechnicianPhotoFile(file) {
  if (!file || !file.buffer || !file.originalname || !file.mimetype) {
    throw new AppError("Technician profile photo file is required", 400);
  }

  const mimeType = String(file.mimetype).toLowerCase().trim();
  if (!ALLOWED_TECHNICIAN_PHOTO_MIMES.has(mimeType)) {
    throw new AppError(
      `Unsupported photo type: ${mimeType}. Allowed: JPEG, PNG, WebP`,
      400
    );
  }

  const rule = ALLOWED_MIME_MAP[mimeType];
  const baseName = path.basename(String(file.originalname)).replace(/[^\w.\- ()]/g, "_");
  const ext = path.extname(baseName).toLowerCase();
  if (!ext || !rule.extensions.includes(ext)) {
    throw new AppError(
      `File extension "${ext || "(none)"}" does not match MIME type ${mimeType}`,
      400
    );
  }

  if (!Number.isFinite(file.size) || file.size <= 0 || file.buffer.length === 0) {
    throw new AppError("Uploaded photo is empty", 400);
  }
  if (file.size > MAX_TECHNICIAN_PHOTO_BYTES) {
    throw new AppError("Technician profile photo exceeds the 5 MB limit", 400);
  }

  const detectedMime = detectFileSignature(file.buffer);
  if (!detectedMime || detectedMime !== mimeType) {
    throw new AppError(
      `Photo content signature (${detectedMime || "unknown"}) does not match declared MIME type (${mimeType})`,
      400
    );
  }

  return {
    extension: ext,
    safeFilename: baseName.slice(0, 255),
    mimeType,
  };
}

export function getS3Config() {
  const bucket = process.env.OBJECT_STORAGE_BUCKET || process.env.S3_BUCKET;
  const region = process.env.OBJECT_STORAGE_REGION || process.env.S3_REGION || "auto";
  const accessKeyId =
    process.env.OBJECT_STORAGE_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey =
    process.env.OBJECT_STORAGE_SECRET_ACCESS_KEY || process.env.S3_SECRET_ACCESS_KEY;
  const endpoint = process.env.OBJECT_STORAGE_ENDPOINT || process.env.S3_ENDPOINT || undefined;

  const hasAny = Boolean(bucket || accessKeyId || secretAccessKey || endpoint);
  const hasAll = Boolean(bucket && accessKeyId && secretAccessKey);

  // Hosted servers (e.g. Render) have ephemeral disks: local files vanish on restart
  // or redeploy, so never fall back to local storage there.
  const isHosted = process.env.NODE_ENV === "production" || Boolean(process.env.RENDER);
  if (isHosted && !hasAll) {
    throw new AppError(
      "Object storage is not configured for production. Required: OBJECT_STORAGE_BUCKET, OBJECT_STORAGE_ACCESS_KEY_ID, OBJECT_STORAGE_SECRET_ACCESS_KEY",
      503
    );
  }

  if (hasAny && !hasAll) {
    throw new AppError(
      "Incomplete object storage configuration: OBJECT_STORAGE_BUCKET, OBJECT_STORAGE_ACCESS_KEY_ID, and OBJECT_STORAGE_SECRET_ACCESS_KEY must all be set",
      503
    );
  }

  if (!hasAll) return null;

  const client = new S3Client({
    region,
    endpoint,
    forcePathStyle: Boolean(endpoint),
    credentials: { accessKeyId, secretAccessKey },
  });

  return { client, bucket };
}

/** Human-readable storage mode for startup diagnostics (no secrets). */
export function describeStorageMode() {
  try {
    return getS3Config()
      ? "object storage (S3/R2)"
      : "local disk (development only: files are visible only to this machine)";
  } catch (err) {
    return `UNAVAILABLE - ${err.message}`;
  }
}

/** Response headers for private media. CORP "same-site" lets the app's own origins embed it. */
function setPrivateMediaHeaders(res, mimeType) {
  res.set("Cache-Control", "private, no-store");
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Cross-Origin-Resource-Policy", "same-site");
  // Browsers' built-in PDF viewers do not run inside a sandboxed document.
  res.set(
    "Content-Security-Policy",
    mimeType === "application/pdf"
      ? "default-src 'none'; object-src 'self'; style-src 'unsafe-inline'"
      : "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox"
  );
  res.set("Content-Type", mimeType);
}

async function fetchStoredObject(s3, params) {
  try {
    return await s3.client.send(new GetObjectCommand(params));
  } catch (err) {
    if (err?.name === "NoSuchKey" || err?.$metadata?.httpStatusCode === 404) {
      throw new AppError("This file is missing from storage", 404);
    }
    if (err?.name === "InvalidRange") {
      throw new AppError("Requested range not satisfiable", 416);
    }
    console.error(
      JSON.stringify({ level: "error", event: "OBJECT_STORAGE_READ_FAILED", error: err?.name || String(err) })
    );
    throw new AppError("File storage is temporarily unavailable", 502);
  }
}

function streamTo(res, source) {
  // pipeline destroys both sides on failure or client disconnect
  pipeline(source, res, () => {});
  return res;
}

function buildStorageKey(requestId, stage, extension) {
  const id = crypto.randomUUID();
  return `jobs/${String(requestId)}/${stage}/${id}${extension}`;
}

function resolveLocalPrivatePath(storageKey) {
  const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.resolve(PRIVATE_LOCAL_ROOT, normalized);
  if (!fullPath.startsWith(PRIVATE_LOCAL_ROOT + path.sep)) {
    throw new AppError("Invalid storage key", 400);
  }
  return fullPath;
}

/**
 * Stores an attachment buffer in private object storage (S3/R2 when configured,
 * otherwise private local disk outside public web roots). Never returns a public URL.
 */
export async function storePrivateAttachment({ requestId, stage, file, extension, mimeType }) {
  const storageKey = buildStorageKey(requestId, stage, extension);
  const s3 = getS3Config();

  if (s3) {
    await s3.client.send(
      new PutObjectCommand({
        Bucket: s3.bucket,
        Key: storageKey,
        Body: file.buffer,
        ContentType: mimeType,
        Metadata: {
          requestId: String(requestId),
          stage: String(stage),
        },
      })
    );
    return { storageKey, storageProvider: "s3" };
  }

  const destPath = resolveLocalPrivatePath(storageKey);
  await fs.mkdir(path.dirname(destPath), { recursive: true });
  await fs.writeFile(destPath, file.buffer);
  return { storageKey, storageProvider: "local_private" };
}

/**
 * Streams a private attachment to an authorized Express response from S3/R2
 * or private local disk. Never exposes public or permanent object URLs.
 */
function parseByteRange(rangeHeader, size) {
  if (!rangeHeader || !rangeHeader.startsWith("bytes=")) return null;

  const match = rangeHeader.match(/^bytes=(\d*)-(\d*)$/);
  if (!match) return null;

  let start;
  let end;
  if (match[1]) {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : size - 1;
  } else if (match[2]) {
    const suffixLength = Number(match[2]);
    if (suffixLength <= 0) return null;
    start = Math.max(0, size - suffixLength);
    end = size - 1;
  } else {
    return null;
  }

  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start || start >= size) {
    return null;
  }

  return { start, end: Math.min(end, size - 1) };
}

export async function sendPrivateAttachment(
  res,
  attachment,
  { download = false, rangeHeader = "" } = {}
) {
  const safeDispositionName = String(attachment.originalFilename || "attachment")
    .replace(/[\r\n"\\]/g, "_")
    .slice(0, 200);

  setPrivateMediaHeaders(res, attachment.mimeType);
  res.set(
    "Content-Disposition",
    `${download ? "attachment" : "inline"}; filename="${safeDispositionName}"`
  );
  res.set("Accept-Ranges", "bytes");

  if (attachment.storageProvider === "s3") {
    const s3 = getS3Config();
    if (!s3) {
      throw new AppError("Object storage is not configured to read this attachment", 503);
    }
    const objectParams = {
      Bucket: s3.bucket,
      Key: attachment.storageKey,
    };
    if (rangeHeader) objectParams.Range = rangeHeader;
    const obj = await fetchStoredObject(s3, objectParams);
    if (obj.ContentRange) {
      res.set("Content-Range", obj.ContentRange);
      res.status(206);
    }
    if (obj.ContentLength) {
      res.set("Content-Length", String(obj.ContentLength));
    }
    if (typeof obj.Body?.pipe === "function") {
      return streamTo(res, obj.Body);
    }
    const bytes = await obj.Body.transformToByteArray();
    return res.send(Buffer.from(bytes));
  }

  const filePath = resolveLocalPrivatePath(attachment.storageKey);
  try {
    const stat = await fs.stat(filePath);
    const range = parseByteRange(rangeHeader, stat.size);
    if (rangeHeader && !range) {
      res.set("Content-Range", `bytes */${stat.size}`);
      return res.status(416).end();
    }
    if (range) {
      res.set("Content-Range", `bytes ${range.start}-${range.end}/${stat.size}`);
      res.set("Content-Length", String(range.end - range.start + 1));
      res.status(206);
      return streamTo(res, createReadStream(filePath, range));
    }
    res.set("Content-Length", String(stat.size));
    return streamTo(res, createReadStream(filePath));
  } catch {
    res.removeHeader("Content-Disposition");
    throw new AppError("This file is missing from storage", 404);
  }
}

export async function storePrivateTechnicianPhoto({
  technicianId,
  file,
  extension,
  mimeType,
}) {
  const storageKey = `technicians/${String(technicianId)}/profile/${crypto.randomUUID()}${extension}`;
  const s3 = getS3Config();

  if (s3) {
    await s3.client.send(
      new PutObjectCommand({
        Bucket: s3.bucket,
        Key: storageKey,
        Body: file.buffer,
        ContentType: mimeType,
        Metadata: {
          technicianId: String(technicianId),
        },
      })
    );
    return { storageKey, storageProvider: "s3" };
  }

  const destPath = resolveLocalPrivatePath(storageKey);
  await fs.mkdir(path.dirname(destPath), { recursive: true });
  await fs.writeFile(destPath, file.buffer);
  return { storageKey, storageProvider: "local_private" };
}

export async function sendPrivateTechnicianPhoto(res, userDoc) {
  setPrivateMediaHeaders(res, userDoc.profilePhotoMimeType || "image/jpeg");
  res.set("Content-Disposition", 'inline; filename="technician-profile"');

  if (userDoc.profilePhotoProvider === "s3") {
    const s3 = getS3Config();
    if (!s3) {
      throw new AppError("Object storage is not configured to read this photo", 503);
    }
    const obj = await fetchStoredObject(s3, {
      Bucket: s3.bucket,
      Key: userDoc.profilePhotoKey,
    });
    if (obj.ContentLength) {
      res.set("Content-Length", String(obj.ContentLength));
    }
    if (typeof obj.Body?.pipe === "function") {
      return streamTo(res, obj.Body);
    }
    const bytes = await obj.Body.transformToByteArray();
    return res.send(Buffer.from(bytes));
  }

  const filePath = resolveLocalPrivatePath(userDoc.profilePhotoKey);
  try {
    await fs.access(filePath);
  } catch {
    throw new AppError("Profile photo not found in private storage", 404);
  }

  return streamTo(res, createReadStream(filePath));
}

export async function deletePrivateAttachment(attachment) {
  if (attachment.storageProvider === "s3") {
    const s3 = getS3Config();
    if (s3) {
      await s3.client.send(
        new DeleteObjectCommand({
          Bucket: s3.bucket,
          Key: attachment.storageKey,
        })
      );
    }
    return;
  }

  const filePath = resolveLocalPrivatePath(attachment.storageKey);
  await fs.unlink(filePath).catch(() => {});
}
