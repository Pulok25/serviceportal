import mongoose from "mongoose";
import { CATEGORIES } from "./User.js";

const maintenanceScheduleSchema = new mongoose.Schema(
  {
    equipmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Equipment",
      required: true,
      index: true,
    },
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    intervalDays: { type: Number, required: true, min: 7 },
    lastServiceAt: { type: Date, default: null },
    nextServiceAt: { type: Date, required: true, index: true },
    assignedTechnicianId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    checklistRef: { type: String, trim: true, default: "" },
    reminderCreatedForDate: { type: Date, default: null },
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const MaintenanceSchedule =
  mongoose.models.MaintenanceSchedule ||
  mongoose.model("MaintenanceSchedule", maintenanceScheduleSchema);
export default MaintenanceSchedule;
