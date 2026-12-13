import { Router } from "express";
import {
  listInvoices,
  getInvoiceById,
  createInvoice,
  issueInvoice,
  recordPayment,
  submitFinalPayment,
  markInvoicePaid,
  voidInvoice,
} from "../controllers/invoiceController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const invoiceRouter = Router();

invoiceRouter.use(authenticate);

invoiceRouter.get(
  "/",
  authorizeRoles("customer", "ac_manager", "generator_manager", "owner", "super_admin"),
  listInvoices
);
invoiceRouter.get(
  "/:id",
  authorizeRoles("customer", "ac_manager", "generator_manager", "owner", "super_admin"),
  getInvoiceById
);
invoiceRouter.post(
  "/",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  createInvoice
);
invoiceRouter.post(
  "/:id/issue",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  issueInvoice
);
invoiceRouter.post(
  "/:id/payments",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  recordPayment
);
invoiceRouter.post("/:id/pay", authorizeRoles("customer"), submitFinalPayment);
invoiceRouter.post(
  "/:id/mark-paid",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  markInvoicePaid
);
invoiceRouter.post(
  "/:id/void",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  voidInvoice
);

export default invoiceRouter;
