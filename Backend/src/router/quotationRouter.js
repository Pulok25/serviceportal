import { Router } from "express";
import {
  listQuotations,
  requestQuotation,
  createQuotation,
  decideStandaloneQuotation,
} from "../controllers/quotationController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const quotationRouter = Router();

quotationRouter.use(authenticate);

quotationRouter.get(
  "/",
  authorizeRoles("customer", "ac_manager", "generator_manager", "super_admin"),
  listQuotations
);
quotationRouter.post("/request", authorizeRoles("customer"), requestQuotation);
quotationRouter.post(
  "/",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  createQuotation
);
quotationRouter.post("/:id/decide", authorizeRoles("customer"), decideStandaloneQuotation);

export default quotationRouter;
