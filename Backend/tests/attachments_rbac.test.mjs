import test from "node:test";
import assert from "node:assert/strict";
import {
  validateAttachmentFile,
  storePrivateAttachment,
  MAX_FILE_SIZE_BYTES,
} from "../src/services/storageService.js";
import { canUserAccessJobAttachments } from "../src/controllers/attachmentController.js";
import { ROLES } from "../src/models/User.js";
import { authorizeRoles, getManagerCategoryFilter } from "../src/middleware/auth.js";

function makeMp4Buffer(brand = "isom", compatBrand = "mp42") {
  const buf = Buffer.alloc(24, 0);
  buf.writeUInt32BE(24, 0);
  buf.write("ftyp", 4, "ascii");
  buf.write(brand, 8, "ascii");
  buf.write(compatBrand, 16, "ascii");
  return buf;
}

function makeMovBuffer() {
  const buf = Buffer.alloc(20, 0);
  buf.writeUInt32BE(20, 0);
  buf.write("ftyp", 4, "ascii");
  buf.write("qt  ", 8, "ascii");
  return buf;
}

function makeWebpBuffer() {
  const buf = Buffer.alloc(16, 0);
  buf.write("RIFF", 0, "ascii");
  buf.write("WEBP", 8, "ascii");
  return buf;
}

test("Attachment validation - accepts valid magic-byte signatures for JPEG, PNG, WebP, MP4, WebM, MOV, and PDF", () => {
  const validFiles = [
    {
      originalname: "before-ac.jpg",
      mimetype: "image/jpeg",
      buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]),
      expectedCategory: "image",
    },
    {
      originalname: "before-ac.png",
      mimetype: "image/png",
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]),
      expectedCategory: "image",
    },
    {
      originalname: "before-ac.webp",
      mimetype: "image/webp",
      buffer: makeWebpBuffer(),
      expectedCategory: "image",
    },
    {
      originalname: "compressor-noise.mp4",
      mimetype: "video/mp4",
      buffer: makeMp4Buffer("isom"),
      expectedCategory: "video",
    },
    {
      originalname: "compressor-noise.webm",
      mimetype: "video/webm",
      buffer: Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42]),
      expectedCategory: "video",
    },
    {
      originalname: "iphone-clip.mov",
      mimetype: "video/quicktime",
      buffer: makeMovBuffer(),
      expectedCategory: "video",
    },
    {
      originalname: "service-checklist.pdf",
      mimetype: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n%"),
      expectedCategory: "document",
    },
  ];

  for (const f of validFiles) {
    const res = validateAttachmentFile({
      originalname: f.originalname,
      mimetype: f.mimetype,
      size: f.buffer.length,
      buffer: f.buffer,
    });
    assert.equal(res.category, f.expectedCategory);
    assert.equal(res.mimeType, f.mimetype);
  }
});

test("Attachment validation - rejects spoofed MIME, renamed HTML/JS, wrong extension, truncated, and empty files", () => {
  // Spoofed MIME: PNG bytes declared as image/jpeg
  assert.throws(
    () =>
      validateAttachmentFile({
        originalname: "fake.jpg",
        mimetype: "image/jpeg",
        size: 9,
        buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]),
      }),
    /does not match declared MIME type/i
  );

  // Renamed HTML disguised as JPEG
  assert.throws(
    () =>
      validateAttachmentFile({
        originalname: "evil.jpg",
        mimetype: "image/jpeg",
        size: 32,
        buffer: Buffer.from("<html><script>alert(1)</script></html>"),
      }),
    /valid supported binary signature/i
  );

  // Renamed JavaScript disguised as PDF
  assert.throws(
    () =>
      validateAttachmentFile({
        originalname: "payload.pdf",
        mimetype: "application/pdf",
        size: 24,
        buffer: Buffer.from("console.log('pwned');"),
      }),
    /valid supported binary signature/i
  );

  // Non-video ISO BMFF (HEIC) disguised as MP4
  assert.throws(
    () =>
      validateAttachmentFile({
        originalname: "photo.mp4",
        mimetype: "video/mp4",
        size: 24,
        buffer: makeMp4Buffer("heic", "mif1"),
      }),
    /valid supported binary signature/i
  );

  // Incorrect extension
  assert.throws(
    () =>
      validateAttachmentFile({
        originalname: "spoofed.png",
        mimetype: "image/jpeg",
        size: 4,
        buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      }),
    /does not match MIME type/i
  );

  // Truncated JPEG (2 bytes)
  assert.throws(
    () =>
      validateAttachmentFile({
        originalname: "truncated.jpg",
        mimetype: "image/jpeg",
        size: 2,
        buffer: Buffer.from([0xff, 0xd8]),
      }),
    /valid supported binary signature/i
  );

  // Empty buffer
  assert.throws(
    () =>
      validateAttachmentFile({
        originalname: "empty.pdf",
        mimetype: "application/pdf",
        size: 0,
        buffer: Buffer.alloc(0),
      }),
    /empty/i
  );

  // Oversized image
  assert.throws(
    () =>
      validateAttachmentFile({
        originalname: "huge.png",
        mimetype: "image/png",
        size: MAX_FILE_SIZE_BYTES.image + 1,
        buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      }),
    /exceeds/i
  );
});

test("Attachment RBAC - enforces job ownership, technician assignment, manager scope, owner, and super_admin", () => {
  const sr = {
    customerId: "cust-1",
    assignedTechnicianId: "tech-1",
    category: "AC",
  };

  assert.equal(canUserAccessJobAttachments({ _id: "cust-1", role: "customer" }, sr), true);
  assert.equal(canUserAccessJobAttachments({ _id: "cust-2", role: "customer" }, sr), false);

  assert.equal(canUserAccessJobAttachments({ _id: "tech-1", role: "technician" }, sr), true);
  assert.equal(canUserAccessJobAttachments({ _id: "tech-2", role: "technician" }, sr), false);

  assert.equal(canUserAccessJobAttachments({ _id: "mgr-1", role: "ac_manager" }, sr), true);
  assert.equal(canUserAccessJobAttachments({ _id: "mgr-2", role: "generator_manager" }, sr), false);

  assert.equal(canUserAccessJobAttachments({ _id: "owner-1", role: "owner" }, sr), true);
  assert.equal(canUserAccessJobAttachments({ _id: "admin-1", role: "super_admin" }, sr), true);
});

test("Owner Role RBAC - separate from customer and super_admin, business-wide scope without super_admin privileges", () => {
  assert.ok(ROLES.includes("owner"));
  assert.ok(ROLES.includes("customer"));
  assert.ok(ROLES.includes("super_admin"));

  assert.equal(getManagerCategoryFilter({ role: "owner" }), null);

  // Owner allowed on financial/operational routes
  const financialGuard = authorizeRoles("owner", "super_admin");
  let nextErr = null;
  financialGuard({ user: { role: "owner" } }, {}, (err) => {
    nextErr = err || null;
  });
  assert.equal(nextErr, null);

  // Owner rejected on super_admin-only system config routes
  const superAdminOnlyGuard = authorizeRoles("super_admin");
  let forbiddenErr = null;
  superAdminOnlyGuard({ user: { role: "owner" } }, {}, (err) => {
    forbiddenErr = err;
  });
  assert.equal(forbiddenErr.status, 403);

  // Customer & Technician rejected on financial/operational routes
  for (const role of ["customer", "technician"]) {
    let err = null;
    financialGuard({ user: { role } }, {}, (e) => {
      err = e;
    });
    assert.equal(err.status, 403);
  }
});

test("Production Object Storage - fails safely (503) when NODE_ENV=production and S3/R2 env vars are missing", async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevBucket = process.env.OBJECT_STORAGE_BUCKET;
  const prevS3Bucket = process.env.S3_BUCKET;
  try {
    process.env.NODE_ENV = "production";
    delete process.env.OBJECT_STORAGE_BUCKET;
    delete process.env.S3_BUCKET;

    await assert.rejects(
      () =>
        storePrivateAttachment({
          requestId: "req-1",
          stage: "before_inspection",
          file: { buffer: Buffer.from("x"), size: 1 },
          extension: ".jpg",
          mimeType: "image/jpeg",
        }),
      (err) => err.status === 503 && /not configured for production/i.test(err.message)
    );
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevBucket !== undefined) process.env.OBJECT_STORAGE_BUCKET = prevBucket;
    if (prevS3Bucket !== undefined) process.env.S3_BUCKET = prevS3Bucket;
  }
});

test("Attachment validation - rejects SVG and executable uploads", () => {
  for (const [originalname, mimetype] of [
    ["xss.svg", "image/svg+xml"],
    ["malware.exe", "application/x-msdownload"],
  ]) {
    assert.throws(
      () =>
        validateAttachmentFile({
          originalname,
          mimetype,
          size: 100,
          buffer: Buffer.from("data"),
        }),
      /Unsupported file type/i
    );
  }
});
