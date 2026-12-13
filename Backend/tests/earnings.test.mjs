import test from "node:test";
import assert from "node:assert/strict";

const FIXED_LABOUR_RATE = 800;
const SERVICING_COMMISSION_RATE = 0.45;

function calculateTechnicianEarnings(labourUnits, servicingCharge) {
  const fixedLabourPayment = labourUnits * FIXED_LABOUR_RATE;
  const servicingCommission = Math.round(servicingCharge * SERVICING_COMMISSION_RATE);
  const totalEarnings = fixedLabourPayment + servicingCommission;
  return { fixedLabourPayment, servicingCommission, totalEarnings };
}

test("Technician earnings - Core formula validation", () => {
  // Test case 2: 2 labour + 2000 servicing = 2500
  const tc2 = calculateTechnicianEarnings(2, 2000);
  assert.equal(tc2.totalEarnings, 2500, "2 labour + 2000 servicing should equal 2500");
  assert.equal(tc2.fixedLabourPayment, 1600, "Fixed labour should be 2 * 800 = 1600");
  assert.equal(tc2.servicingCommission, 900, "Servicing commission should be 2000 * 0.45 = 900");

  // Test case 3: 3 labour + 4000 servicing = 4200
  const tc3 = calculateTechnicianEarnings(3, 4000);
  assert.equal(tc3.totalEarnings, 4200, "3 labour + 4000 servicing should equal 4200");
  assert.equal(tc3.fixedLabourPayment, 2400, "Fixed labour should be 3 * 800 = 2400");
  assert.equal(tc3.servicingCommission, 1800, "Servicing commission should be 4000 * 0.45 = 1800");
});

test("Technician earnings - Edge cases", () => {
  // 0 labour + 1000 servicing
  const ec1 = calculateTechnicianEarnings(0, 1000);
  assert.equal(ec1.totalEarnings, 450, "0 labour + 1000 servicing = 450");
  assert.equal(ec1.fixedLabourPayment, 0);
  assert.equal(ec1.servicingCommission, 450);

  // 5 labour + 0 servicing
  const ec2 = calculateTechnicianEarnings(5, 0);
  assert.equal(ec2.totalEarnings, 4000, "5 labour + 0 servicing = 4000");
  assert.equal(ec2.fixedLabourPayment, 4000);
  assert.equal(ec2.servicingCommission, 0);

  // 1 labour + 0 servicing
  const ec3 = calculateTechnicianEarnings(1, 0);
  assert.equal(ec3.totalEarnings, 800, "1 labour + 0 servicing = 800");
  assert.equal(ec3.fixedLabourPayment, 800);
  assert.equal(ec3.servicingCommission, 0);
});

test("Technician earnings - Test case 1 discrepancy documentation", () => {
  // Spec says 2300, but formula gives 1700
  // 1 labour + 2000 servicing = 800 + 900 = 1700
  // 2300 would require 75% commission on servicing, not 45%
  const tc1 = calculateTechnicianEarnings(1, 2000);
  assert.equal(tc1.totalEarnings, 1700, "Formula correctly gives 1700 for 1 labour + 2000 servicing");
  assert.equal(tc1.fixedLabourPayment, 800);
  assert.equal(tc1.servicingCommission, 900);
  // Note: Spec expectation of 2300 appears to be a typo - 2300 = 800 + 1500 = 800 + 2000 * 0.75
});

test("Technician earnings - Rounding behavior", () => {
  // Test that Math.round is used for commission
  const r1 = calculateTechnicianEarnings(1, 100); // 100 * 0.45 = 45
  assert.equal(r1.servicingCommission, 45);

  const r2 = calculateTechnicianEarnings(1, 111); // 111 * 0.45 = 49.95 -> 50
  assert.equal(r2.servicingCommission, 50);

  const r3 = calculateTechnicianEarnings(1, 112); // 112 * 0.45 = 50.4 -> 50
  assert.equal(r3.servicingCommission, 50);

  const r4 = calculateTechnicianEarnings(1, 113); // 113 * 0.45 = 50.85 -> 51
  assert.equal(r4.servicingCommission, 51);
});

test("Technician earnings - Boundary values", () => {
  // Large values
  const large = calculateTechnicianEarnings(10, 100000);
  assert.equal(large.fixedLabourPayment, 8000);
  assert.equal(large.servicingCommission, 45000);
  assert.equal(large.totalEarnings, 53000);

  // Very small values
  const small = calculateTechnicianEarnings(1, 1); // 1 * 0.45 = 0.45 -> 0
  assert.equal(small.servicingCommission, 0);
  assert.equal(small.totalEarnings, 800);
});

test("Technician earnings - Constants verification", () => {
  assert.equal(FIXED_LABOUR_RATE, 800, "Fixed labour rate should be BDT 800");
  assert.equal(SERVICING_COMMISSION_RATE, 0.45, "Servicing commission rate should be 45%");
});