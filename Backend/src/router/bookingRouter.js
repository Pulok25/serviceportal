import { Router } from "express";
import {
  createBooking,
  submitVisitFeePayment,
  listRequests,
  getRequestById,
  verifyVisitFee,
  reviewRequest,
  assignTechnician,
  startInspection,
  submitDiagnosis,
  sendQuotation,
  decideQuotation,
  recordPartInstallation,
  submitCompletionReport,
  verifyAndClose,
  cancelRequest,
  listAssignableTechnicians,
  createStaffBooking,
  updateJobStatus,
} from "../controllers/requestController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const bookingRouter = Router();

bookingRouter.use(authenticate);

// Manager: technicians eligible for assignment (must be registered before "/:id")
bookingRouter.get(
  "/technicians",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  listAssignableTechnicians
);

// Shared role-scoped listing & detail
bookingRouter.get("/", listRequests);
bookingRouter.get("/:id", getRequestById);

// Customer actions
bookingRouter.post("/", authorizeRoles("customer"), createBooking);
bookingRouter.post("/:id/payment", authorizeRoles("customer"), submitVisitFeePayment);
bookingRouter.post("/:id/quotation/decision", authorizeRoles("customer"), decideQuotation);

// Customer (before Assigned) or Manager/Super Admin cancellation
bookingRouter.post(
  "/:id/cancel",
  authorizeRoles("customer", "ac_manager", "generator_manager", "super_admin"),
  cancelRequest
);

// Manager / Super Admin actions
bookingRouter.post(
  "/staff-create",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  createStaffBooking
);
bookingRouter.post(
  "/:id/status",
  authorizeRoles("technician", "ac_manager", "generator_manager", "super_admin"),
  updateJobStatus
);
bookingRouter.post(
  "/:id/verify-payment",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  verifyVisitFee
);
bookingRouter.post(
  "/:id/review",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  reviewRequest
);
bookingRouter.post(
  "/:id/assign",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  assignTechnician
);
bookingRouter.post(
  "/:id/quotation",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  sendQuotation
);
bookingRouter.post(
  "/:id/close",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  verifyAndClose
);

// Technician actions
bookingRouter.post("/:id/inspect", authorizeRoles("technician"), startInspection);
bookingRouter.post("/:id/diagnosis", authorizeRoles("technician"), submitDiagnosis);
bookingRouter.post("/:id/parts", authorizeRoles("technician"), recordPartInstallation);
bookingRouter.post("/:id/complete", authorizeRoles("technician"), submitCompletionReport);

export default bookingRouter;
