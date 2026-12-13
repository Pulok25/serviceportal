import AuditLog from "../models/AuditLog.js";

export async function recordAudit({
  actorId = null,
  actorRole = "system",
  action,
  entityType,
  entityId,
  oldValues = null,
  newValues = null,
  isSuperAdminOverride = false,
  ip = "",
}) {
  try {
    await AuditLog.create({
      actorId,
      actorRole,
      action,
      entityType,
      entityId: String(entityId),
      oldValues,
      newValues,
      isSuperAdminOverride,
      ip,
    });
    return true;
  } catch (err) {
    console.error("Failed to write audit log:", err?.message);
    return false;
  }
}
