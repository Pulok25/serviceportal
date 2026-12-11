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
    intervalDays: { type: Number, default: 90, min: 7 },
    maintenanceType: {
      type: String,
      enum: ["general", "lube_oil_250h", "fuel_filter_500h", "monthly", "yearly", "amc"],
      default: "general",
    },
    hourInterval: { type: Number, min: 1, default: null }, // e.g. 250 for lube oil, 500 for fuel filter
    lastHourMeter: { type: Number, min: 0, default: 0 },
    nextDueHourMeter: { type: Number, min: 0, default: null, index: true },
    amcContractId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AmcContract",
      default: null,
    },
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
