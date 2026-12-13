import { Router } from "express";
import {
  listPartsRequests,
  createPartsRequest,
  updatePartsRequestStatus,
  listSuppliers,
  createSupplier,
  updateSupplier,
  listSupplierQuotations,
  createSupplierQuotation,
  selectSupplierQuotation,
  listPurchaseOrders,
  createPurchaseOrder,
  listGrns,
  createAndApproveGrn,
  listSupplierPayments,
  createSupplierPayment,
} from "../controllers/procurementController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const procurementRouter = Router();

procurementRouter.use(authenticate);

// Operational Parts Requests (Manager, Technician, Super Admin — zero supplier financial data)
procurementRouter.get(
  "/parts-requests",
  authorizeRoles("technician", "ac_manager", "generator_manager", "owner", "super_admin"),
  listPartsRequests
);
procurementRouter.post(
  "/parts-requests",
  authorizeRoles("technician", "ac_manager", "generator_manager", "super_admin"),
  createPartsRequest
);
procurementRouter.patch(
  "/parts-requests/:id/status",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  updatePartsRequestStatus
);

// Supplier & Financial Procurement (Owner read-only; Super Admin full access)
procurementRouter.get("/suppliers", authorizeRoles("owner", "super_admin"), listSuppliers);
procurementRouter.post("/suppliers", authorizeRoles("super_admin"), createSupplier);
procurementRouter.patch("/suppliers/:id", authorizeRoles("super_admin"), updateSupplier);

procurementRouter.get("/supplier-quotations", authorizeRoles("owner", "super_admin"), listSupplierQuotations);
procurementRouter.post("/supplier-quotations", authorizeRoles("super_admin"), createSupplierQuotation);
procurementRouter.post("/supplier-quotations/:id/select", authorizeRoles("super_admin"), selectSupplierQuotation);

procurementRouter.get("/purchase-orders", authorizeRoles("owner", "super_admin"), listPurchaseOrders);
procurementRouter.post("/purchase-orders", authorizeRoles("super_admin"), createPurchaseOrder);

procurementRouter.get("/grn", authorizeRoles("owner", "super_admin"), listGrns);
procurementRouter.post("/grn", authorizeRoles("super_admin"), createAndApproveGrn);

procurementRouter.get("/supplier-payments", authorizeRoles("owner", "super_admin"), listSupplierPayments);
procurementRouter.post("/supplier-payments", authorizeRoles("super_admin"), createSupplierPayment);

export default procurementRouter;
