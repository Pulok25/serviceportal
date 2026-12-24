/**
 * Removes the empty-string paymentTrxId from completion reports. Such an empty value
 * collides in the unique index, so a second report without a payment cannot be saved.
 *
 *   node scripts/clear_empty_payment_trxid.mjs           # dry run, changes nothing
 *   node scripts/clear_empty_payment_trxid.mjs --apply   # removes the empty values
 */
import "dotenv/config";
import mongoose from "mongoose";

const apply = process.argv.includes("--apply");
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not set");

await mongoose.connect(uri, { dbName: process.env.MONGODB_DB_NAME || "genacfix-auth" });
const reports = mongoose.connection.db.collection("completionreports");
const filter = { paymentTrxId: "" };
const count = await reports.countDocuments(filter);
console.log(`Completion reports with an empty paymentTrxId: ${count}`);

if (apply && count > 0) {
  const result = await reports.updateMany(filter, { $unset: { paymentTrxId: "" } });
  console.log(`Removed the empty value from ${result.modifiedCount} report(s).`);
} else if (!apply) {
  console.log("Dry run: nothing changed. Re-run with --apply to remove them.");
}
await mongoose.disconnect();
