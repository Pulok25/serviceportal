import { Router } from "express";
import {
  listServiceTypes,
  createServiceType,
  updateServiceType,
  listParts,
  getPartById,
  createPart,
  updatePart,
  deactivatePart,
  adjustPartStock,
  listStockMovements,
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
catalogRouter.patch(
  "/service-types/:id",
  authorizeRoles("super_admin"),
  updateServiceType
);

// Products / Parts Catalog (price stripped in controller for technicians)
catalogRouter.get("/parts", listParts);
catalogRouter.get("/parts/:id", getPartById);
catalogRouter.post("/parts", authorizeRoles("super_admin"), createPart);
catalogRouter.patch("/parts/:id", authorizeRoles("super_admin"), updatePart);
catalogRouter.delete("/parts/:id", authorizeRoles("super_admin"), deactivatePart);
catalogRouter.post("/parts/:id/adjust-stock", authorizeRoles("super_admin"), adjustPartStock);
catalogRouter.get(
  "/stock-movements",
  authorizeRoles("ac_manager", "generator_manager", "owner", "super_admin"),
  listStockMovements
);

export default catalogRouter;
