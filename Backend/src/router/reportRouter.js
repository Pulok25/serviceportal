import { Router } from "express";
import { getOperationalReport, getFinancialReport } from "../controllers/reportController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const reportRouter = Router();

reportRouter.use(authenticate);

reportRouter.get(
  "/operational",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  getOperationalReport
);

// STRICTLY Super Admin ONLY
reportRouter.get(
  "/financial",
  authorizeRoles("super_admin"),
  getFinancialReport
);

export default reportRouter;
