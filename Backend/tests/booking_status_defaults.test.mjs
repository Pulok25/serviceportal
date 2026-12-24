import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import ServiceRequest from "../src/models/ServiceRequest.js";

// A new booking that has no explicit status must default to Submitted. Closed is only
// reachable through verifyAndClose, which requires the job to be Completed first.
test("schema default for a new booking is Submitted", () => {
  const doc = new ServiceRequest({
    requestId: "GF-TEST-1",
    customerId: new mongoose.Types.ObjectId(),
    equipmentId: new mongoose.Types.ObjectId(),
    category: "AC",
    serviceType: "repair",
    bookingType: "scheduled",
    address: "House 1, Dhaka",
    problemDescription: "Not cooling",
    visitFeeAmount: 500,
  });
  assert.equal(doc.status, "Submitted");
  assert.equal(doc.isArchived, false);
});

test("Closed is a valid stored status but not a default", () => {
  const schemaPath = ServiceRequest.schema.path("status");
  assert.ok(schemaPath.enumValues.includes("Closed"));
  assert.notEqual(schemaPath.defaultValue, "Closed");
});
