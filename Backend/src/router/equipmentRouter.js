import { Router } from "express";
import {
  listMyEquipment,
  listAllEquipment,
  createEquipment,
  createEquipmentForCustomer,
  updateEquipment,
  updateHourMeter,
  getEquipmentHistory,
  archiveEquipment,
} from "../controllers/equipmentController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const equipmentRouter = Router();

equipmentRouter.use(authenticate);

// Staff routes (registered before /:id)
equipmentRouter.get(
  "/all",
  authorizeRoles("ac_manager", "generator_manager", "owner", "super_admin"),
  listAllEquipment
);
equipmentRouter.post(
  "/staff",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  createEquipmentForCustomer
);

// Customer routes (preserved)
equipmentRouter.get("/", authorizeRoles("customer"), listMyEquipment);
equipmentRouter.post("/", authorizeRoles("customer"), createEquipment);
equipmentRouter.patch(
  "/:id",
  authorizeRoles("customer", "ac_manager", "generator_manager", "super_admin"),
  updateEquipment
);
equipmentRouter.patch(
  "/:id/hour-meter",
  authorizeRoles("technician", "ac_manager", "generator_manager", "super_admin"),
  updateHourMeter
);
equipmentRouter.get(
  "/:id/history",
  authorizeRoles("customer", "ac_manager", "generator_manager", "owner", "super_admin"),
  getEquipmentHistory
);
equipmentRouter.delete("/:id", authorizeRoles("customer"), archiveEquipment);

export default equipmentRouter;
