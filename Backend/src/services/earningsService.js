import { AppError } from "../utils/errors.js";

export const FIXED_LABOUR_RATE = 800;
export const SERVICING_COMMISSION_RATE = 0.45;

/**
 * Pure, deterministic technician earnings calculator.
 * Enforces explicit non-negative integer labourUnits (never silently defaults to 1)
 * and non-negative finite servicingCharge, returning integer BDT amounts.
 */
export function calculateTechnicianEarnings(labourUnits, servicingCharge) {
  if (
    typeof labourUnits !== "number" ||
    !Number.isFinite(labourUnits) ||
    !Number.isInteger(labourUnits) ||
    labourUnits < 0
  ) {
    throw new AppError(
      "Valid non-negative integer labourUnits is required (missing or invalid value cannot default to 1)",
      400
    );
  }

  if (
    typeof servicingCharge !== "number" ||
    !Number.isFinite(servicingCharge) ||
    servicingCharge < 0
  ) {
    throw new AppError("Valid non-negative servicingCharge is required", 400);
  }

  const fixedLabourPayment = labourUnits * FIXED_LABOUR_RATE;
  const servicingCommission = Math.round(servicingCharge * SERVICING_COMMISSION_RATE);
  const totalEarnings = fixedLabourPayment + servicingCommission;

  return {
    labourUnits,
    servicingCharge,
    fixedLabourPayment,
    servicingCommission,
    totalEarnings,
  };
}
