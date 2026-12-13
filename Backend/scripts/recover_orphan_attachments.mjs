import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import {
  parseRecoveryArgs,
  recoverOrphanAttachments,
} from "../src/services/attachmentRecoveryService.js";

async function run() {
  const { confirmDelete } = parseRecoveryArgs(process.argv.slice(2));

  await connectDB();
  const summary = await recoverOrphanAttachments({ confirmDelete });

  console.log(
    JSON.stringify(
      {
        event: confirmDelete
          ? "ORPHAN_ATTACHMENT_RECOVERY_COMPLETE"
          : "ORPHAN_ATTACHMENT_RECOVERY_DRY_RUN",
        ...summary,
      },
      null,
      2
    )
  );

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error(
    JSON.stringify(
      {
        event: "ORPHAN_ATTACHMENT_RECOVERY_FAILED",
        error: err?.message || String(err),
      },
      null,
      2
    )
  );
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
