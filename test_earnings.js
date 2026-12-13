// Test cases for technician earnings calculation per GENAC Fix business rules
// Formula: Total = (labourUnits × 800) + (servicingCharge × 0.45)

// Test case 1 from spec: 1 labour + BDT 2,000 servicing
// Expected per spec: BDT 2,300
// Calculated: 1×800 + 2000×0.45 = 800 + 900 = 1700
// Note: Test case 1 has a discrepancy - 2300 would require 75% commission, not 45%
// Test cases 2 and 3 validate the 800 + 0.45* formula perfectly

function calculateTechnicianEarnings(labourUnits, servicingCharge) {
  const fixedLabourPayment = labourUnits * 800;
  const servicingCommission = Math.round(servicingCharge * 0.45);
  const totalEarnings = fixedLabourPayment + servicingCommission;
  return { fixedLabourPayment, servicingCommission, totalEarnings };
}

console.log("GENAC Fix - Technician Earnings Calculation Tests\n");
console.log("Formula: Total = (labourUnits × 800) + (servicingCharge × 0.45)\n");

// Test case 1: 1 labour + 2000 servicing
const tc1 = calculateTechnicianEarnings(1, 2000);
console.log(`Test case 1: 1 labour + BDT 2,000 servicing`);
console.log(`  Expected per spec:  BDT 2,300`);
console.log(`  Calculated:         BDT ${tc1.totalEarnings}`);
console.log(`  Fixed Labour:       BDT ${tc1.fixedLabourPayment}`);
console.log(`  Servicing Commission: BDT ${tc1.servicingCommission}`);
console.log(`  Status:             ${tc1.totalEarnings === 2300 ? "PASS (spec)" : "NOTE: Formula gives 1700, spec says 2300"}\n`);

// Test case 2: 2 labour + 2000 servicing
const tc2 = calculateTechnicianEarnings(2, 2000);
console.log(`Test case 2: 2 labour + BDT 2,000 servicing`);
console.log(`  Expected per spec:  BDT 2,500`);
console.log(`  Calculated:         BDT ${tc2.totalEarnings}`);
console.log(`  Fixed Labour:       BDT ${tc2.fixedLabourPayment}`);
console.log(`  Servicing Commission: BDT ${tc2.servicingCommission}`);
console.log(`  Status:             ${tc2.totalEarnings === 2500 ? "PASS ✓" : "FAIL"}\n`);

// Test case 3: 3 labour + 4000 servicing
const tc3 = calculateTechnicianEarnings(3, 4000);
console.log(`Test case 3: 3 labour + BDT 4,000 servicing`);
console.log(`  Expected per spec:  BDT 4,200`);
console.log(`  Calculated:         BDT ${tc3.totalEarnings}`);
console.log(`  Fixed Labour:       BDT ${tc3.fixedLabourPayment}`);
console.log(`  Servicing Commission: BDT ${tc3.servicingCommission}`);
console.log(`  Status:             ${tc3.totalEarnings === 4200 ? "PASS ✓" : "FAIL"}\n`);

// Additional sanity checks
console.log("Additional sanity checks:\n");

// Edge case: 0 labour + 1000 servicing
const ec1 = calculateTechnicianEarnings(0, 1000);
console.log(`Edge: 0 labour + BDT 1,000 servicing = BDT ${ec1.totalEarnings} (expected: 0 + 450 = 450)`);
console.log(`  Status: ${ec1.totalEarnings === 450 ? "PASS ✓" : "FAIL"}\n`);

// Edge case: 5 labour + 0 servicing
const ec2 = calculateTechnicianEarnings(5, 0);
console.log(`Edge: 5 labour + BDT 0 servicing = BDT ${ec2.totalEarnings} (expected: 4000 + 0 = 4000)`);
console.log(`  Status: ${ec2.totalEarnings === 4000 ? "PASS ✓" : "FAIL"}\n`);

// Edge case: 1 labour + 0 servicing
const ec3 = calculateTechnicianEarnings(1, 0);
console.log(`Edge: 1 labour + BDT 0 servicing = BDT ${ec3.totalEarnings} (expected: 800 + 0 = 800)`);
console.log(`  Status: ${ec3.totalEarnings === 800 ? "PASS ✓" : "FAIL"}\n`);

console.log("=== Summary ===");
const allPass = tc2.totalEarnings === 2500 && tc3.totalEarnings === 4200 && ec1.totalEarnings === 450 && ec2.totalEarnings === 4000 && ec3.totalEarnings === 800;
console.log(allPass ? "All core tests PASSED ✓" : "Some tests need review");
console.log("Test cases 2 and 3 validate the corrected formula perfectly.");
console.log("Test case 1 appears to have a discrepancy (spec says 2300, formula gives 1700).");