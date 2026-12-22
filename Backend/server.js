import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import "dotenv/config";
import connectDB from "./config/db.js";
import apiRouter from "./src/router/index.js";
import { verifyEmailTransporter } from "./src/services/emailService.js";
import { errorHandler } from "./src/utils/errors.js";
import { describeStorageMode } from "./src/services/storageService.js";

const app = express();
const port = Number(process.env.PORT) || 4000;
const host = "0.0.0.0";
const isProduction = process.env.NODE_ENV === "production";

function parseAllowedOrigins() {
  const raw = process.env.FRONTEND_URL || (isProduction ? "" : "http://localhost:5173");
  return raw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

const allowedOrigins = parseAllowedOrigins();

// Trust a single reverse proxy hop (e.g. Render) for accurate req.ip and secure cookies
app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use(helmet());
app.use(compression());
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(
  cors({
    origin(requestOrigin, callback) {
      // Allow requests with no Origin header (health checks, server-to-server, curl)
      if (!requestOrigin) {
        return callback(null, true);
      }
      const normalized = requestOrigin.replace(/\/+$/, "");
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use("/api", apiRouter);
app.use(errorHandler);

let server;

async function startServer() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET environment variable is not defined");
  }

  const startTime = Date.now();
  await connectDB();

  server = app.listen(port, host, () => {
    const bootMs = Date.now() - startTime;
    console.log(`GenacFix API running on http://${host}:${port} (${bootMs}ms)`);
    console.log(`Attachment storage: ${describeStorageMode()}`);
    verifyEmailTransporter().catch(() => {});
  });
}

async function shutdown(signal) {
  console.log(`${signal} received, shutting down gracefully...`);
  const forceExitTimer = setTimeout(() => {
    console.error("Forced shutdown after timeout");
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close(false);
    }
    clearTimeout(forceExitTimer);
    process.exit(0);
  } catch (err) {
    console.error("Error during shutdown:", err?.message || err);
    process.exit(1);
  }
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

startServer().catch((err) => {
  console.error("Failed to start GenacFix API:", err?.message || err);
  process.exit(1);
});
