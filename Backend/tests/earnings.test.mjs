import test from "node:test";
import assert from "node:assert/strict";
import {
  FIXED_LABOUR_RATE,
  SERVICING_COMMISSION_RATE,
  calculateTechnicianEarnings,
} from "../src/services/earningsService.js";

test("Technician earnings - Constants verification", () => {
  assert.equal(FIXED_LABOUR_RATE, 800);
  assert.equal(SERVICING_COMMISSION_RATE, 0.45);
});

test("Technician earnings - Core formula validation", () => {
  const tc2 = calculateTechnicianEarnings(2, 2000);
  assert.equal(tc2.fixedLabourPayment, 1600);
  assert.equal(tc2.servicingCommission, 900);
  assert.equal(tc2.totalEarnings, 2500);

  const tc3 = calculateTechnicianEarnings(3, 4000);
  assert.equal(tc3.fixedLabourPayment, 2400);
  assert.equal(tc3.servicingCommission, 1800);
  assert.equal(tc3.totalEarnings, 4200);
});

test("Technician earnings - Zero labour and zero servicing cases", () => {
  const zeroLabour = calculateTechnicianEarnings(0, 1000);
  assert.equal(zeroLabour.fixedLabourPayment, 0);
  assert.equal(zeroLabour.servicingCommission, 450);
  assert.equal(zeroLabour.totalEarnings, 450);

  const zeroServicing = calculateTechnicianEarnings(5, 0);
  assert.equal(zeroServicing.fixedLabourPayment, 4000);
  assert.equal(zeroServicing.servicingCommission, 0);
  assert.equal(zeroServicing.totalEarnings, 4000);

  const bothZero = calculateTechnicianEarnings(0, 0);
  assert.equal(bothZero.totalEarnings, 0);
});

test("Technician earnings - Missing or invalid labourUnits must be rejected (no silent fallback to 1)", () => {
  for (const invalidLabour of [undefined, null, "", "1", -1, 1.5, NaN, Infinity]) {
    assert.throws(
      () => calculateTechnicianEarnings(invalidLabour, 2000),
      (err) => err.status === 400 && /labourUnits/i.test(err.message)
    );
  }
});

test("Technician earnings - Invalid servicingCharge must be rejected", () => {
  for (const invalidCharge of [undefined, null, "", "2000", -50, NaN, Infinity]) {
    assert.throws(
      () => calculateTechnicianEarnings(1, invalidCharge),
      (err) => err.status === 400 && /servicingCharge/i.test(err.message)
    );
  }
});

test("Technician earnings - Integer BDT rounding behavior", () => {
  const res = calculateTechnicianEarnings(1, 101);
  assert.equal(res.servicingCommission, Math.round(101 * 0.45)); // 45
  assert.equal(res.totalEarnings, 845);
});
