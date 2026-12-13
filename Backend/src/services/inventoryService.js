import mongoose from "mongoose";
import PartCatalog from "../models/PartCatalog.js";
import StockMovement from "../models/StockMovement.js";
import { recordAudit } from "./auditService.js";
import { AppError } from "../utils/errors.js";

/**
 * Runs a callback inside a MongoDB transaction if supported by the topology,
 * retrying on transient write conflicts, otherwise runs without a transaction
 * while relying on atomic conditional updates.
 */
export async function withOptionalTransaction(fn) {
  const MAX_RETRIES = 5;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    let session = null;
    try {
      session = await mongoose.startSession();
      session.startTransaction();
      const result = await fn(session);
      await session.commitTransaction();
      return result;
    } catch (err) {
      if (session) {
        try {
          await session.abortTransaction();
        } catch {
          // ignore abort error
        }
      }
      const msg = String(err?.message || "");
      if (
        msg.includes("Transaction numbers are only allowed on a replica set") ||
        msg.includes("does not support transactions")
      ) {
        return fn(null);
      }
      const isTransient =
        err?.hasErrorLabel?.("TransientTransactionError") ||
        err?.code === 112 ||
        msg.includes("Write conflict");
      if (isTransient && attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 15 + Math.floor(Math.random() * 35)));
        continue;
      }
      throw err;
    } finally {
      if (session) {
        session.endSession();
      }
    }
  }
}

export async function addStock({
  partId,
  quantity,
  referenceType,
  referenceId = "",
  reason = "Stock added",
  performedBy,
  session = null,
}) {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new AppError("Quantity must be greater than zero", 400);
  }
  const opts = session ? { session } : {};
  const existing = await PartCatalog.findById(partId, null, opts);
  if (!existing) throw new AppError("Product/part not found", 404);

  const prevOnHand = existing.stockQuantity || 0;
  const prevReserved = existing.reservedQuantity || 0;

  const updated = await PartCatalog.findOneAndUpdate(
    { _id: partId },
    { $inc: { stockQuantity: quantity } },
    { new: true, ...opts }
  );

  await StockMovement.create(
    [
      {
        partId: updated._id,
        movementType: "addition",
        quantity,
        previousOnHand: prevOnHand,
        newOnHand: updated.stockQuantity,
        previousReserved: prevReserved,
        newReserved: updated.reservedQuantity,
        referenceType,
        referenceId: String(referenceId || ""),
        reason,
        performedBy,
      },
    ],
    opts
  );

  await recordAudit({
    actorId: performedBy,
    actorRole: "system",
    action: "STOCK_ADDED",
    entityType: "PartCatalog",
    entityId: updated._id,
    oldValues: { stockQuantity: prevOnHand },
    newValues: { stockQuantity: updated.stockQuantity, quantity, referenceType, referenceId },
  });

  return updated;
}

export async function reserveStock({
  partId,
  quantity,
  referenceType,
  referenceId = "",
  reason = "Stock reserved",
  performedBy,
  session = null,
}) {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new AppError("Quantity must be greater than zero", 400);
  }
  const opts = session ? { session } : {};
  const existing = await PartCatalog.findById(partId, null, opts);
  if (!existing) throw new AppError("Product/part not found", 404);

  const prevOnHand = existing.stockQuantity || 0;
  const prevReserved = existing.reservedQuantity || 0;

  const updated = await PartCatalog.findOneAndUpdate(
    {
      _id: partId,
      $expr: {
        $gte: [{ $subtract: ["$stockQuantity", "$reservedQuantity"] }, quantity],
      },
    },
    { $inc: { reservedQuantity: quantity } },
    { new: true, ...opts }
  );

  if (!updated) {
    throw new AppError(
      `Insufficient available stock for ${existing.name} (available: ${Math.max(
        0,
        prevOnHand - prevReserved
      )}, requested: ${quantity})`,
      400
    );
  }

  await StockMovement.create(
    [
      {
        partId: updated._id,
        movementType: "reservation",
        quantity,
        previousOnHand: prevOnHand,
        newOnHand: updated.stockQuantity,
        previousReserved: prevReserved,
        newReserved: updated.reservedQuantity,
        referenceType,
        referenceId: String(referenceId || ""),
        reason,
        performedBy,
      },
    ],
    opts
  );

  return updated;
}

export async function releaseReservedStock({
  partId,
  quantity,
  referenceType,
  referenceId = "",
  reason = "Reservation released",
  performedBy,
  session = null,
}) {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new AppError("Quantity must be greater than zero", 400);
  }
  const opts = session ? { session } : {};
  const existing = await PartCatalog.findById(partId, null, opts);
  if (!existing) throw new AppError("Product/part not found", 404);

  const prevOnHand = existing.stockQuantity || 0;
  const prevReserved = existing.reservedQuantity || 0;
  const releaseQty = Math.min(quantity, prevReserved);
  if (releaseQty <= 0) return existing;

  const updated = await PartCatalog.findOneAndUpdate(
    { _id: partId, reservedQuantity: { $gte: releaseQty } },
    { $inc: { reservedQuantity: -releaseQty } },
    { new: true, ...opts }
  );

  if (!updated) {
    throw new AppError("Concurrent reservation release conflict", 409);
  }

  await StockMovement.create(
    [
      {
        partId: updated._id,
        movementType: "release",
        quantity: releaseQty,
        previousOnHand: prevOnHand,
        newOnHand: updated.stockQuantity,
        previousReserved: prevReserved,
        newReserved: updated.reservedQuantity,
        referenceType,
        referenceId: String(referenceId || ""),
        reason,
        performedBy,
      },
    ],
    opts
  );

  return updated;
}

export async function deductStock({
  partId,
  quantity,
  useReserved = false,
  referenceType,
  referenceId = "",
  reason = "Stock deducted",
  performedBy,
  session = null,
}) {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new AppError("Quantity must be greater than zero", 400);
  }
  const opts = session ? { session } : {};
  const existing = await PartCatalog.findById(partId, null, opts);
  if (!existing) throw new AppError("Product/part not found", 404);

  const prevOnHand = existing.stockQuantity || 0;
  const prevReserved = existing.reservedQuantity || 0;
  const reservedToRelease = useReserved ? Math.min(quantity, prevReserved) : 0;

  // Prevent deducting unreserved stock that is already reserved for someone else
  const minRequiredOnHand = useReserved ? quantity : quantity + prevReserved;

  const updated = await PartCatalog.findOneAndUpdate(
    {
      _id: partId,
      stockQuantity: { $gte: minRequiredOnHand },
      ...(reservedToRelease > 0 ? { reservedQuantity: { $gte: reservedToRelease } } : {}),
    },
    {
      $inc: {
        stockQuantity: -quantity,
        ...(reservedToRelease > 0 ? { reservedQuantity: -reservedToRelease } : {}),
      },
    },
    { new: true, ...opts }
  );

  if (!updated) {
    throw new AppError(
      `Insufficient stock for ${existing.name} (on hand: ${prevOnHand}, reserved: ${prevReserved}, requested: ${quantity})`,
      400
    );
  }

  await StockMovement.create(
    [
      {
        partId: updated._id,
        movementType: "deduction",
        quantity,
        previousOnHand: prevOnHand,
        newOnHand: updated.stockQuantity,
        previousReserved: prevReserved,
        newReserved: updated.reservedQuantity,
        referenceType,
        referenceId: String(referenceId || ""),
        reason,
        performedBy,
      },
    ],
    opts
  );

  await recordAudit({
    actorId: performedBy,
    actorRole: "system",
    action: "STOCK_DEDUCTED",
    entityType: "PartCatalog",
    entityId: updated._id,
    oldValues: { stockQuantity: prevOnHand, reservedQuantity: prevReserved },
    newValues: {
      stockQuantity: updated.stockQuantity,
      reservedQuantity: updated.reservedQuantity,
      quantity,
      referenceType,
      referenceId,
    },
  });

  return updated;
}

export async function adjustStock({
  partId,
  delta,
  reason,
  performedBy,
  session = null,
}) {
  if (!Number.isFinite(delta) || delta === 0) {
    throw new AppError("Adjustment delta must be non-zero", 400);
  }
  const opts = session ? { session } : {};
  const existing = await PartCatalog.findById(partId, null, opts);
  if (!existing) throw new AppError("Product/part not found", 404);

  const prevOnHand = existing.stockQuantity || 0;
  const prevReserved = existing.reservedQuantity || 0;

  if (prevOnHand + delta < 0) {
    throw new AppError("Stock adjustment cannot result in negative on-hand stock", 400);
  }

  const filter =
    delta < 0
      ? { _id: partId, stockQuantity: { $gte: Math.abs(delta) } }
      : { _id: partId };

  const updated = await PartCatalog.findOneAndUpdate(
    filter,
    { $inc: { stockQuantity: delta } },
    { new: true, ...opts }
  );

  if (!updated) {
    throw new AppError("Concurrent stock adjustment conflict", 409);
  }

  await StockMovement.create(
    [
      {
        partId: updated._id,
        movementType: "adjustment",
        quantity: delta,
        previousOnHand: updated.stockQuantity - delta,
        newOnHand: updated.stockQuantity,
        previousReserved: prevReserved,
        newReserved: updated.reservedQuantity,
        referenceType: "ManualAdjustment",
        referenceId: "",
        reason: reason || "Manual stock adjustment",
        performedBy,
      },
    ],
    opts
  );

  await recordAudit({
    actorId: performedBy,
    actorRole: "super_admin",
    action: "STOCK_ADJUSTED",
    entityType: "PartCatalog",
    entityId: updated._id,
    oldValues: { stockQuantity: prevOnHand },
    newValues: { stockQuantity: updated.stockQuantity, delta, reason },
  });

  return updated;
}
