import { Router } from "express";
import {
  listAmcContracts,
  createAmcContract,
  updateAmcStatus,
} from "../controllers/amcController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const amcRouter = Router();

amcRouter.use(authenticate);

amcRouter.get(
  "/",
  authorizeRoles("customer", "ac_manager", "generator_manager", "super_admin"),
  listAmcContracts
);
amcRouter.post(
  "/",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  createAmcContract
);
amcRouter.patch(
  "/:id/status",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  updateAmcStatus
);

export default amcRouter;
