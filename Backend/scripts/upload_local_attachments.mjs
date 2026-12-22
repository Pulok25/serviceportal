/**
 * Moves attachments that were saved to local disk into S3/R2 so that every server
 * (and every Manager) can read them.
 *
 * Run on the machine that holds Backend/storage/private_attachments/, with the
 * OBJECT_STORAGE_* variables set.
 *
 *   node scripts/upload_local_attachments.mjs           # dry run, changes nothing
 *   node scripts/upload_local_attachments.mjs --apply   # upload and update records
 *
 * Local files are never deleted.
 */
import "dotenv/config";
import fs from "fs/promises";
import path from "path";
import mongoose from "mongoose";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import connectDB from "../config/db.js";
import JobAttachment from "../src/models/JobAttachment.js";
import User from "../src/models/User.js";
import { getS3Config, PRIVATE_LOCAL_ROOT } from "../src/services/storageService.js";

const apply = process.argv.includes("--apply");
const s3 = getS3Config();
if (apply && !s3) {
  console.error("Object storage is not configured. Set the OBJECT_STORAGE_* variables first.");
  process.exit(1);
}

async function migrate(label, key, mimeType, markMigrated) {
  const filePath = path.resolve(PRIVATE_LOCAL_ROOT, key);
  if (!filePath.startsWith(PRIVATE_LOCAL_ROOT + path.sep)) return "skipped";
  let body;
  try {
    body = await fs.readFile(filePath);
  } catch {
    console.log(`MISSING  ${label} ${key}`);
    return "missing";
  }
  if (!apply) {
    console.log(`WOULD UPLOAD  ${label} ${key}`);
    return "pending";
  }
  await s3.client.send(
    new PutObjectCommand({ Bucket: s3.bucket, Key: key, Body: body, ContentType: mimeType })
  );
  await markMigrated();
  console.log(`UPLOADED  ${label} ${key}`);
  return "uploaded";
}

await connectDB();
const counts = {};
const tally = (result) => (counts[result] = (counts[result] || 0) + 1);

for (const att of await JobAttachment.find({ storageProvider: "local_private" }).lean()) {
  tally(
    await migrate("attachment", att.storageKey, att.mimeType, () =>
      JobAttachment.updateOne({ _id: att._id }, { $set: { storageProvider: "s3" } })
    )
  );
}
for (const user of await User.find({ profilePhotoProvider: "local_private" }).lean()) {
  if (!user.profilePhotoKey) continue;
  tally(
    await migrate("photo", user.profilePhotoKey, user.profilePhotoMimeType || "image/jpeg", () =>
      User.updateOne({ _id: user._id }, { $set: { profilePhotoProvider: "s3" } })
    )
  );
}

console.log(apply ? "Done:" : "Dry run:", counts);
await mongoose.disconnect();
