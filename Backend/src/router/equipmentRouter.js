import { Router } from "express";
import {
  listMyEquipment,
  createEquipment,
  updateEquipment,
  archiveEquipment,
} from "../controllers/equipmentController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const equipmentRouter = Router();

equipmentRouter.use(authenticate, authorizeRoles("customer"));

equipmentRouter.get("/", listMyEquipment);
equipmentRouter.post("/", createEquipment);
equipmentRouter.patch("/:id", updateEquipment);
equipmentRouter.delete("/:id", archiveEquipment);

export default equipmentRouter;
