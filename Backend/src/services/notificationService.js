import Notification from "../models/Notification.js";
import User from "../models/User.js";

export async function notifyUser({
  userId,
  type,
  title,
  message,
  relatedRequestId = null,
  relatedEntityType = "",
  relatedEntityId = "",
}) {
  if (!userId) return null;
  try {
    return await Notification.create({
      userId,
      type,
      title,
      message,
      relatedRequestId,
      relatedEntityType,
      relatedEntityId: relatedEntityId ? String(relatedEntityId) : "",
    });
  } catch (err) {
    console.error("Notification create error:", err?.message || err);
    return null;
  }
}

export async function notifyRoles({
  roles,
  type,
  title,
  message,
  relatedRequestId = null,
  relatedEntityType = "",
  relatedEntityId = "",
}) {
  try {
    const users = await User.find({ role: { $in: roles }, isActive: true }).select("_id");
    if (!users.length) return [];
    const docs = users.map((u) => ({
      userId: u._id,
      type,
      title,
      message,
      relatedRequestId,
      relatedEntityType,
      relatedEntityId: relatedEntityId ? String(relatedEntityId) : "",
    }));
    return await Notification.insertMany(docs);
  } catch (err) {
    console.error("Role notification error:", err?.message || err);
    return [];
  }
}
