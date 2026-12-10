import { Router } from "express";
import {
  listServiceTypes,
  createServiceType,
  listParts,
  createPart,
} from "../controllers/catalogController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const catalogRouter = Router();

catalogRouter.use(authenticate);

// Service Types
catalogRouter.get("/service-types", listServiceTypes);
catalogRouter.post(
  "/service-types",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  createServiceType
);

// Original Parts Catalog
catalogRouter.get("/parts", listParts);
catalogRouter.post(
  "/parts",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  createPart
);

export default catalogRouter;
