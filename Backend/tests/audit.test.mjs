import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.JWT_SECRET = "test-jwt-secret-for-audit-suite-only";
process.env.NODE_ENV = "test";

import apiRouter from "../src/router/index.js";
import { errorHandler } from "../src/utils/errors.js";
import User from "../src/models/User.js";
import Session from "../src/models/Session.js";
import AuditLog from "../src/models/AuditLog.js";
import SystemSettings from "../src/models/SystemSettings.js";
import PartCatalog from "../src/models/PartCatalog.js";
import ServiceType from "../src/models/ServiceType.js";
import ProductInquiry from "../src/models/ProductInquiry.js";
import Notification from "../src/models/Notification.js";
import ServiceRequest from "../src/models/ServiceRequest.js";
import PartsRequest from "../src/models/PartsRequest.js";
import AmcContract from "../src/models/AmcContract.js";
import MaintenanceSchedule from "../src/models/MaintenanceSchedule.js";
import Invoice from "../src/models/Invoice.js";
import PurchaseOrder from "../src/models/PurchaseOrder.js";
import GoodsReceivedNote from "../src/models/GoodsReceivedNote.js";
import SupplierPayment from "../src/models/SupplierPayment.js";
import Supplier from "../src/models/Supplier.js";
import Counter from "../src/models/Counter.js";

let server;
let baseUrl;
let activeRole = "super_admin";

const USERS = {
  super_admin: {
    _id: new mongoose.Types.ObjectId("650000000000000000000001"),
    name: "Super Admin Test",
    email: "super@genacfix.test",
    role: "super_admin",
    isActive: true,
    tokenVersion: 0,
  },
  ac_manager: {
    _id: new mongoose.Types.ObjectId("650000000000000000000002"),
    name: "AC Manager Test",
    email: "acmgr@genacfix.test",
    role: "ac_manager",
    categoryScope: "AC",
    isActive: true,
    tokenVersion: 0,
  },
  technician: {
    _id: new mongoose.Types.ObjectId("650000000000000000000003"),
    name: "Tech Test",
    email: "tech@genacfix.test",
    role: "technician",
    isActive: true,
    tokenVersion: 0,
  },
  customer: {
    _id: new mongoose.Types.ObjectId("650000000000000000000004"),
    name: "Customer Test",
    email: "cust@genacfix.test",
    role: "customer",
    isActive: true,
    tokenVersion: 0,
  },
};

function makeCookieFor(role) {
  const user = USERS[role];
  const token = jwt.sign(
    { sub: user._id.toString(), jti: `jti-${role}`, tv: 0, role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
  return `genacfix_token=${token}`;
}

function makeChain(result) {
  return {
    select() { return this; },
    sort() { return this; },
    limit() { return this; },
    populate() { return this; },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
  };
}

before(async () => {
  // Stub Mongoose models so no production DB is touched
  Session.findOne = async ({ userId }) => ({
    _id: "sess-1",
    userId,
    tokenId: "jti",
    revokedAt: null,
    expiresAt: new Date(Date.now() + 3600000),
  });
  User.findById = async (id) => {
    const match = Object.values(USERS).find((u) => u._id.toString() === String(id));
    if (!match) return null;
    return { ...match, save: async () => match };
  };
  User.find = () => makeChain([USERS.super_admin, USERS.ac_manager]);
  User.findOne = async ({ email }) => (email === "dup@genacfix.test" ? USERS.customer : null);
  User.create = async (doc) => ({ _id: new mongoose.Types.ObjectId(), ...doc });
  AuditLog.create = async (doc) => doc;
  AuditLog.find = () => makeChain([{ _id: "log-1", action: "PRODUCT_CREATED", actorRole: "super_admin", entityType: "PartCatalog", createdAt: new Date() }]);
  SystemSettings.findOne = async () => ({
    _id: "settings-1",
    scheduledVisitFee: 500,
    emergencyVisitFee: 1000,
    emergencyStartHour: "10:00",
    emergencyEndHour: "18:00",
    agreementVersion: "1.0",
    toObject() { return { ...this }; },
    save: async () => this,
  });

  const samplePart = {
    _id: new mongoose.Types.ObjectId("660000000000000000000001"),
    name: "Perkins Oil Filter",
    brand: "Perkins",
    category: "Generator",
    unitPrice: 3000,
    stockQuantity: 20,
    reservedQuantity: 0,
    importerName: "Secret Importer",
    batchNumber: "BATCH-99",
    isActive: true,
    toJSON() { return { ...this }; },
    save: async () => samplePart,
  };
  PartCatalog.find = () => makeChain([samplePart]);
  PartCatalog.findOne = async (q) => (String(q?._id) === samplePart._id.toString() ? samplePart : null);
  PartCatalog.findById = async (id) => (String(id) === samplePart._id.toString() ? samplePart : null);
  PartCatalog.create = async (doc) => ({ ...doc, _id: new mongoose.Types.ObjectId(), toJSON() { return { ...this }; } });
  PartCatalog.findByIdAndUpdate = async (id) => (String(id) === samplePart._id.toString() ? { ...samplePart, isActive: false } : null);

  const sampleService = {
    _id: new mongoose.Types.ObjectId("670000000000000000000001"),
    code: "repair",
    name: "AC Compressor Repair",
    description: "Full compressor diagnostics and repair",
    category: "AC",
    defaultDurationMinutes: 90,
    indicativePrice: "BDT 2,500",
    isActive: true,
    save: async () => sampleService,
  };
  ServiceType.find = () => makeChain([sampleService]);
  ServiceType.findById = async (id) => (String(id) === sampleService._id.toString() ? sampleService : null);
  ServiceType.create = async (doc) => {
    if (doc.code === "repair" && doc.category === "AC") {
      const err = new Error("Duplicate");
      err.code = 11000;
      throw err;
    }
    return { _id: new mongoose.Types.ObjectId(), ...doc };
  };

  Counter.findOneAndUpdate = async () => ({ seq: 1 });
  ProductInquiry.create = async (doc) => ({ _id: new mongoose.Types.ObjectId(), ...doc });
  Notification.create = async (doc) => doc;
  Notification.find = () => makeChain([{ _id: "n-1", message: "Test notification", isRead: false }]);
  Notification.findOneAndUpdate = async (q) => (q._id === "n-1" ? { _id: "n-1", isRead: true } : null);

  ServiceRequest.countDocuments = async () => 5;
  PartsRequest.countDocuments = async () => 2;
  AmcContract.countDocuments = async () => 1;
  MaintenanceSchedule.countDocuments = async () => 0;
  Invoice.find = () => makeChain([{ totalAmount: 10000, paidAmount: 7500, balanceDue: 2500 }]);
  PurchaseOrder.aggregate = async () => [{ totalPoValue: 4000 }];
  GoodsReceivedNote.aggregate = async () => [{ totalPurchaseCost: 3000 }];
  SupplierPayment.aggregate = async () => [{ totalPaidToSuppliers: 2000, totalSupplierDue: 1000 }];
  Supplier.find = () => makeChain([{ _id: "sup-1", name: "Cummins BD" }]);
  Supplier.create = async (doc) => ({ _id: new mongoose.Types.ObjectId(), ...doc });

  const app = express();
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use("/api", apiRouter);
  app.use(errorHandler);

  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

beforeEach(() => {
  activeRole = "super_admin";
});

async function reqJson(path, { method = "GET", body, role = activeRole, auth = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth && role) headers.Cookie = makeCookieFor(role);
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

test("1. Health check returns 503 when DB disconnected", async () => {
  const { status, data } = await reqJson("/api/health", { auth: false });
  assert.equal(status, 503);
  assert.equal(data.service, "GenacFix API");
});

test("2. Unauthenticated requests to protected endpoints return 401", async () => {
  for (const path of [
    "/api/admin/staff",
    "/api/catalog/parts",
    "/api/catalog/service-types",
    "/api/reports/operational",
    "/api/reports/financial",
    "/api/notifications",
    "/api/procurement/suppliers",
  ]) {
    const { status } = await reqJson(path, { auth: false });
    assert.equal(status, 401, `Expected 401 for ${path}`);
  }
});

test("3. RBAC rejects non-super_admin on Super Admin endpoints with 403", async () => {
  for (const role of ["customer", "technician", "ac_manager"]) {
    const r1 = await reqJson("/api/admin/staff", { role });
    assert.equal(r1.status, 403, `${role} should get 403 on /api/admin/staff`);

    const r2 = await reqJson("/api/catalog/parts", {
      method: "POST",
      role,
      body: { name: "Test", brand: "Cummins", category: "Generator", unitPrice: 100 },
    });
    assert.equal(r2.status, 403, `${role} should get 403 on POST /api/catalog/parts`);

    const r3 = await reqJson("/api/reports/financial", { role });
    assert.equal(r3.status, 403, `${role} should get 403 on /api/reports/financial`);
  }
});

test("4. Public products strips internal prices/importer and public inquiry validates", async () => {
  const p = await reqJson("/api/public/products", { auth: false });
  assert.equal(p.status, 200);
  assert.equal(p.data.products[0].unitPrice, undefined);
  assert.equal(p.data.products[0].importerName, undefined);
  assert.equal(p.data.products[0].batchNumber, undefined);

  const badInq = await reqJson("/api/public/inquiries", {
    method: "POST",
    auth: false,
    body: { name: "A", phone: "123", message: "hi" },
  });
  assert.equal(badInq.status, 400);
  assert.equal(badInq.data.message, "Validation failed");
  assert.ok(badInq.data.details.length >= 2);
});

test("5. Product creation supports imageUrl + long description (up to 5000 chars) and validates importerName & batchNumber", async () => {
  const longDesc = "Spec line ".repeat(150); // 1500 chars (> old 1000 limit)
  const ok = await reqJson("/api/catalog/parts", {
    method: "POST",
    body: {
      name: "Genuine Perkins Engine Oil Filter 2654403",
      description: longDesc,
      imageUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
      sku: "P554403",
      brand: "Perkins",
      category: "Generator",
      modelNumber: "2654403",
      warrantyMonths: 6,
      importerName: "GenacFix Imports",
      batchNumber: "BATCH-2026-01",
      stockQuantity: 20,
      unitPrice: 3000,
    },
  });
  assert.equal(ok.status, 201);
  assert.equal(ok.data.part.name, "Genuine Perkins Engine Oil Filter 2654403");
  assert.equal(ok.data.part.importerName, "GenacFix Imports");
  assert.equal(ok.data.part.batchNumber, "BATCH-2026-01");

  // Retrieve saved data via GET /api/catalog/parts
  const listRes = await reqJson("/api/catalog/parts");
  assert.equal(listRes.status, 200);
  assert.equal(listRes.data.parts[0].importerName, "Secret Importer");
  assert.equal(listRes.data.parts[0].batchNumber, "BATCH-99");

  // Missing importerName
  const missingImporter = await reqJson("/api/catalog/parts", {
    method: "POST",
    body: {
      name: "Test Filter",
      brand: "Perkins",
      category: "Generator",
      batchNumber: "BATCH-01",
      unitPrice: 100,
    },
  });
  assert.equal(missingImporter.status, 400);
  assert.equal(missingImporter.data.message, "Validation failed");
  assert.ok(missingImporter.data.details.some((d) => d.path === "importerName" && d.message === "Importer name is required"));

  // Missing batchNumber
  const missingBatch = await reqJson("/api/catalog/parts", {
    method: "POST",
    body: {
      name: "Test Filter",
      brand: "Perkins",
      category: "Generator",
      importerName: "GenacFix Imports",
      unitPrice: 100,
    },
  });
  assert.equal(missingBatch.status, 400);
  assert.equal(missingBatch.data.message, "Validation failed");
  assert.ok(missingBatch.data.details.some((d) => d.path === "batchNumber" && d.message === "Batch number is required"));

  // Both empty strings + invalid other fields
  const bad = await reqJson("/api/catalog/parts", {
    method: "POST",
    body: {
      name: "",
      brand: "Perkins",
      category: "InvalidCat",
      importerName: "   ",
      batchNumber: "",
      unitPrice: -50,
    },
  });
  assert.equal(bad.status, 400);
  assert.equal(bad.data.message, "Validation failed");
  assert.ok(bad.data.details.some((d) => d.path === "unitPrice"));
  assert.ok(bad.data.details.some((d) => d.path === "category"));
  assert.ok(bad.data.details.some((d) => d.path === "importerName" && d.message === "Importer name is required"));
  assert.ok(bad.data.details.some((d) => d.path === "batchNumber" && d.message === "Batch number is required"));
});

test("6. Product detail, update, delete, and stock adjustment validation", async () => {
  const detail = await reqJson("/api/catalog/parts/660000000000000000000001");
  assert.equal(detail.status, 200);
  assert.equal(detail.data.part.name, "Perkins Oil Filter");

  const missingDetail = await reqJson("/api/catalog/parts/660000000000000000000099");
  assert.equal(missingDetail.status, 404);

  const up = await reqJson("/api/catalog/parts/660000000000000000000001", {
    method: "PATCH",
    body: { unitPrice: 3500, description: "Updated desc" },
  });
  assert.equal(up.status, 200);
  assert.equal(up.data.part.unitPrice, 3500);

  const missing = await reqJson("/api/catalog/parts/660000000000000000000099", {
    method: "PATCH",
    body: { unitPrice: 100 },
  });
  assert.equal(missing.status, 404);

  const badDelta = await reqJson("/api/catalog/parts/660000000000000000000001/adjust-stock", {
    method: "POST",
    body: { delta: 0, reason: "Zero test" },
  });
  assert.equal(badDelta.status, 400);

  const del = await reqJson("/api/catalog/parts/660000000000000000000001", { method: "DELETE" });
  assert.equal(del.status, 200);
  assert.equal(del.data.part.isActive, false);
});

test("7. Service creation, duplicate 409 handling, and price update (PATCH)", async () => {
  const created = await reqJson("/api/catalog/service-types", {
    method: "POST",
    body: {
      code: "load_test",
      name: "Generator Load Bank Test",
      description: "Full load test",
      category: "Generator",
      defaultDurationMinutes: 120,
      indicativePrice: "BDT 8,500",
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.serviceType.indicativePrice, "BDT 8,500");

  const dup = await reqJson("/api/catalog/service-types", {
    method: "POST",
    body: {
      code: "repair",
      name: "Duplicate AC Repair",
      category: "AC",
      indicativePrice: "BDT 2,000",
    },
  });
  assert.equal(dup.status, 409);

  const updated = await reqJson("/api/catalog/service-types/670000000000000000000001", {
    method: "PATCH",
    body: { indicativePrice: "BDT 3,200", description: "Updated AC repair scope" },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.serviceType.indicativePrice, "BDT 3,200");
});

test("8. Staff creation validation, duplicate email 409, and Settings validation", async () => {
  const badTech = await reqJson("/api/admin/staff", {
    method: "POST",
    body: {
      name: "Tech User",
      email: "t1@genacfix.test",
      password: "Password123",
      phone: "01700000000",
      role: "technician",
      techQualifications: [],
    },
  });
  assert.equal(badTech.status, 400);

  const dupEmail = await reqJson("/api/admin/staff", {
    method: "POST",
    body: {
      name: "Dup User",
      email: "dup@genacfix.test",
      password: "Password123",
      phone: "01700000000",
      role: "ac_manager",
    },
  });
  assert.equal(dupEmail.status, 409);

  const badSettings = await reqJson("/api/admin/settings", {
    method: "PATCH",
    body: { emergencyStartHour: "99" },
  });
  assert.equal(badSettings.status, 400);

  const okSettings = await reqJson("/api/admin/settings", {
    method: "PATCH",
    body: { scheduledVisitFee: 600, emergencyStartHour: "10:00", emergencyEndHour: "18:00" },
  });
  assert.equal(okSettings.status, 200);
});

test("9. Operational & Financial reports, Notifications, Audit logs, and Supplier validation", async () => {
  const op = await reqJson("/api/reports/operational");
  assert.equal(op.status, 200);
  assert.equal(op.data.report.totalRequests, 5);

  const fin = await reqJson("/api/reports/financial");
  assert.equal(fin.status, 200);
  assert.equal(fin.data.report.totalCollected, 7500);

  const notif = await reqJson("/api/notifications");
  assert.equal(notif.status, 200);
  assert.equal(notif.data.notifications.length, 1);

  const logs = await reqJson("/api/admin/audit-logs");
  assert.equal(logs.status, 200);
  assert.equal(logs.data.logs.length, 1);

  const badSup = await reqJson("/api/procurement/suppliers", {
    method: "POST",
    body: { name: "S1", email: "not-an-email" },
  });
  assert.equal(badSup.status, 400);

  const okSup = await reqJson("/api/procurement/suppliers", {
    method: "POST",
    body: { name: "Cummins Parts Ltd", email: "" },
  });
  assert.equal(okSup.status, 201);
});

test("Supplier payment rejects payments exceeding the invoice balance", async () => {
  const res = await reqJson("/api/procurement/supplier-payments", {
    method: "POST",
    body: {
      supplierId: "650000000000000000000005",
      invoiceAmount: 1000,
      paidAmount: 1001,
    },
  });

  assert.equal(res.status, 400);
  assert.match(res.data.message, /cannot exceed/i);
});

test("Malformed JSON request bodies return 400", async () => {
  const res = await fetch(`${baseUrl}/api/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{",
  });

  assert.equal(res.status, 400);
  const data = await res.json();
  assert.match(data.message, /invalid json/i);
});
