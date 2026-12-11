import { Router } from "express";
import mongoose from "mongoose";
import publicRouter from "./publicRouter.js";
import authRouter from "./authRouter.js";
import adminRouter from "./adminRouter.js";
import equipmentRouter from "./equipmentRouter.js";
import catalogRouter from "./catalogRouter.js";
import bookingRouter from "./bookingRouter.js";
import invoiceRouter from "./invoiceRouter.js";
import operationsRouter from "./operationsRouter.js";
import procurementRouter from "./procurementRouter.js";
import quotationRouter from "./quotationRouter.js";
import amcRouter from "./amcRouter.js";
import reportRouter from "./reportRouter.js";

const apiRouter = Router();

apiRouter.get("/health", (_req, res) => {
  res.set("Cache-Control", "no-store");
  const isDbConnected = mongoose.connection.readyState === 1;
  const statusCode = isDbConnected ? 200 : 503;

  res.status(statusCode).json({
    success: isDbConnected,
    status: isDbConnected ? "ok" : "degraded",
    service: "GenacFix API",
    database: isDbConnected ? "connected" : "disconnected",
    uptime: Math.round(process.uptime()),
  });
});

apiRouter.use("/public", publicRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/equipment", equipmentRouter);
apiRouter.use("/catalog", catalogRouter);
apiRouter.use("/bookings", bookingRouter);
apiRouter.use("/invoices", invoiceRouter);
apiRouter.use("/procurement", procurementRouter);
apiRouter.use("/quotations", quotationRouter);
apiRouter.use("/amc", amcRouter);
apiRouter.use("/reports", reportRouter);
apiRouter.use("/", operationsRouter);

export default apiRouter;
