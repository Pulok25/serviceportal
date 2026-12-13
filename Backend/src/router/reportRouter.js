import { Router } from "express";
import { getOperationalReport, getFinancialReport } from "../controllers/reportController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const reportRouter = Router();

reportRouter.use(authenticate);

reportRouter.get(
  "/operational",
  authorizeRoles("ac_manager", "generator_manager", "owner", "super_admin"),
  getOperationalReport
);

// Owner & Super Admin ONLY
reportRouter.get(
  "/financial",
  authorizeRoles("owner", "super_admin"),
  getFinancialReport
);

export default reportRouter;
