import { Router } from "express";
import {
  updateTechAvailability,
  listNotifications,
  markNotificationRead,
  listCustomerServiceRecords,
  submitFeedback,
  updateComplaintStatus,
  createWarrantyClaim,
  listMaintenanceSchedules,
  createMaintenanceSchedule,
  completeMaintenanceSchedule,
  listCustomers,
  listInquiries,
  updateInquiryStatus,
} from "../controllers/operationsController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const operationsRouter = Router();

operationsRouter.use(authenticate);

// Technician availability
operationsRouter.patch(
  "/technician/availability",
  authorizeRoles("technician"),
  updateTechAvailability
);

// Notifications
operationsRouter.get("/notifications", listNotifications);
operationsRouter.patch("/notifications/:id/read", markNotificationRead);

operationsRouter.get(
  "/customer/service-records",
  authorizeRoles("customer"),
  listCustomerServiceRecords
);

// Feedback & Complaints
operationsRouter.post("/feedback", authorizeRoles("customer"), submitFeedback);
operationsRouter.patch(
  "/feedback/:id/complaint-status",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  updateComplaintStatus
);

// Warranty Claims
operationsRouter.post("/warranty-claims", authorizeRoles("customer"), createWarrantyClaim);

// Preventive Maintenance Schedules
operationsRouter.get("/maintenance", listMaintenanceSchedules);
operationsRouter.post(
  "/maintenance",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  createMaintenanceSchedule
);
operationsRouter.patch(
  "/maintenance/:id/complete",
  authorizeRoles("technician", "ac_manager", "generator_manager", "super_admin"),
  completeMaintenanceSchedule
);

// Customers & Product Inquiries
operationsRouter.get(
  "/customers",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  listCustomers
);
operationsRouter.get(
  "/inquiries",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  listInquiries
);
operationsRouter.patch(
  "/inquiries/:id",
  authorizeRoles("ac_manager", "generator_manager", "super_admin"),
  updateInquiryStatus
);

export default operationsRouter;
