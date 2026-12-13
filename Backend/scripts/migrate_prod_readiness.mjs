import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import {
  parseMigrationArgs,
  runProdReadinessMigration,
} from "../src/services/migrationService.js";

async function run() {
  const { dryRun } = parseMigrationArgs(process.argv.slice(2));

  await connectDB();
  const result = await runProdReadinessMigration({ dryRun });

  console.log(
    JSON.stringify(
      {
        event: dryRun
          ? "PROD_READINESS_MIGRATION_DRY_RUN_COMPLETE"
          : "PROD_READINESS_MIGRATION_COMPLETE",
        ...result,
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
        event: "PROD_READINESS_MIGRATION_FAILED",
        error: err?.message || String(err),
        lastCompletedStage: err?.migrationContext?.lastCompletedStage || "none",
        progress: err?.migrationContext?.progress || null,
        partialStageSummary: err?.migrationContext?.partialStageSummary || null,
      },
      null,
      2
    )
  );
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
