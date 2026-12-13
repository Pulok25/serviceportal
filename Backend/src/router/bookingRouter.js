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
  approveTechnicianEarnings,
  recordTechnicianPayment,
} from "../controllers/requestController.js";
import {
  uploadMiddleware,
  listJobAttachments,
  uploadJobAttachments,
  updateJobStageNotes,
  getJobAttachmentContent,
  deleteJobAttachment,
} from "../controllers/attachmentController.js";
import { getTechnicianPhoto } from "../controllers/technicianPhotoController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const bookingRouter = Router();

bookingRouter.use(authenticate);

// Manager / Owner: technicians eligible for assignment (must be registered before "/:id")
bookingRouter.get(
  "/technicians",
  authorizeRoles("ac_manager", "generator_manager", "owner", "super_admin"),
  listAssignableTechnicians
);
bookingRouter.get(
  "/technicians/:id/photo",
  authorizeRoles("ac_manager", "generator_manager", "owner", "super_admin", "technician"),
  getTechnicianPhoto
);

// Shared role-scoped listing & detail
bookingRouter.get("/", listRequests);
bookingRouter.get("/:id", getRequestById);

// Job Before/After Attachments (private object storage, RBAC-protected)
bookingRouter.get("/:id/attachments", listJobAttachments);
bookingRouter.post(
  "/:id/attachments",
  authorizeRoles("technician"),
  uploadMiddleware,
  uploadJobAttachments
);
bookingRouter.patch(
  "/:id/stage-notes",
  authorizeRoles("technician"),
  updateJobStageNotes
);
bookingRouter.get("/:id/attachments/:attachmentId/content", getJobAttachmentContent);
bookingRouter.delete(
  "/:id/attachments/:attachmentId",
  authorizeRoles("technician", "super_admin"),
  deleteJobAttachment
);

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

// Manager / Super Admin: Approve technician earnings (GENAC Fix)
bookingRouter.post(
  "/:id/approve-earnings",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  approveTechnicianEarnings
);

// Manager / Super Admin: Record technician payment (GENAC Fix)
bookingRouter.post(
  "/:id/record-payment",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  recordTechnicianPayment
);

// Technician actions
bookingRouter.post("/:id/inspect", authorizeRoles("technician"), startInspection);
bookingRouter.post("/:id/diagnosis", authorizeRoles("technician"), submitDiagnosis);
bookingRouter.post("/:id/parts", authorizeRoles("technician"), recordPartInstallation);
bookingRouter.post("/:id/complete", authorizeRoles("technician"), submitCompletionReport);

export default bookingRouter;
