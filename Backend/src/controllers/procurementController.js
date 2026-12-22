import { z } from "zod";
import Supplier from "../models/Supplier.js";
import PartsRequest, { PROCUREMENT_STATUSES } from "../models/PartsRequest.js";
import SupplierQuotation from "../models/SupplierQuotation.js";
import PurchaseOrder from "../models/PurchaseOrder.js";
import GoodsReceivedNote from "../models/GoodsReceivedNote.js";
import SupplierPayment from "../models/SupplierPayment.js";
import PartCatalog from "../models/PartCatalog.js";
import ServiceRequest from "../models/ServiceRequest.js";
import { nextSequence } from "../models/Counter.js";
import { addStock, deductStock, withOptionalTransaction } from "../services/inventoryService.js";
import { notifyRoles, notifyUser } from "../services/notificationService.js";
import { recordAudit } from "../services/auditService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";

// ==================== OPERATIONAL PARTS REQUESTS (Manager, Technician, Super Admin) ====================

export const listPartsRequests = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role === "technician") {
    filter.requestedBy = req.user._id;
  }
  if (req.query.status) filter.status = req.query.status;
  if (req.query.serviceRequestId) filter.serviceRequestId = req.query.serviceRequestId;

  const requests = await PartsRequest.find(filter)
    .populate("requestedBy", "name role")
    .populate("customerId", "name phone")
    .populate("serviceRequestId", "requestId status")
    .populate("items.partId", "name sku brand oemPartNumber stockQuantity reservedQuantity")
    .sort({ createdAt: -1 });

  res.json({ success: true, partsRequests: requests });
});

export function resolveGrnItems(items, purchaseOrderItems) {
  const usedItems = new Set();

  return items.map((item) => {
    const matches = purchaseOrderItems
      .map((purchaseOrderItem, index) => ({ purchaseOrderItem, index }))
      .filter(({ purchaseOrderItem }) =>
        item.partId
          ? purchaseOrderItem.partId && String(purchaseOrderItem.partId) === item.partId
          : purchaseOrderItem.partName === item.partName
      );

    if (matches.length !== 1) {
      throw new AppError("Each GRN item must match exactly one Purchase Order item", 400);
    }

    const { purchaseOrderItem, index } = matches[0];
    if (usedItems.has(index)) {
      throw new AppError("A Purchase Order item can only appear once per GRN", 400);
    }
    usedItems.add(index);

    const alreadyReceived = purchaseOrderItem.receivedQuantity || 0;
    const remainingQuantity = purchaseOrderItem.quantity - alreadyReceived;
    if (
      item.orderedQuantity !== purchaseOrderItem.quantity ||
      item.receivedQuantity > remainingQuantity
    ) {
      throw new AppError(
        `GRN quantity exceeds the remaining quantity for ${purchaseOrderItem.partName}`,
        400
      );
    }

    return {
      purchaseOrderIndex: index,
      item: {
        partId: purchaseOrderItem.partId || null,
        partName: purchaseOrderItem.partName,
        orderedQuantity: purchaseOrderItem.quantity,
        receivedQuantity: item.receivedQuantity,
        unitPurchasePrice: item.unitPurchasePrice,
      },
    };
  });
}

export const createPartsRequest = asyncHandler(async (req, res) => {
  const data = z
    .object({
      requestType: z.enum(["customer_order", "service_job", "stock_replenishment"]).default("customer_order"),
      procurementScenario: z.enum(["in_stock", "normal_unavailable", "model_based"]).default("normal_unavailable"),
      estimatedLeadTime: z.string().trim().max(80).optional(),
      serviceRequestId: z.string().optional(),
      customerId: z.string().optional(),
      equipmentId: z.string().optional(),
      generatorBrand: z.string().trim().max(100).optional(),
      engineModel: z.string().trim().max(100).optional(),
      engineSerialNumber: z.string().trim().max(100).optional(),
      expectedArrivalDate: z.string().datetime().optional(),
      operationalNotes: z.string().trim().max(1000).optional(),
      items: z
        .array(
          z.object({
            partId: z.string().optional(),
            partName: z.string().trim().min(2).max(160),
            oemPartNumber: z.string().trim().max(100).optional(),
            modelNumber: z.string().trim().max(100).optional(),
            quantity: z.number().int().min(1),
            notes: z.string().trim().max(300).optional(),
          })
        )
        .min(1),
    })
    .parse(req.body);

  // A technician may only raise parts requests against a job assigned to them.
  // Customer and equipment are taken from that job, never from the request body.
  if (req.user.role === "technician") {
    const job = data.serviceRequestId
      ? await ServiceRequest.findOne({ _id: data.serviceRequestId, assignedTechnicianId: req.user._id })
      : null;
    if (!job) throw new AppError("Forbidden: select one of your assigned jobs", 403);
    data.requestType = "service_job";
    data.customerId = String(job.customerId);
    data.equipmentId = String(job.equipmentId);
  }

  const defaultLeadTime =
    data.procurementScenario === "in_stock"
      ? "In Stock"
      : data.procurementScenario === "model_based"
      ? "7-15 days"
      : "1-2 days";

  const initialStatus =
    data.procurementScenario === "in_stock" ? "Requested" : "Procurement Required";

  const seq = await nextSequence("partsRequest");
  const requestNumber = `PR-${String(seq).padStart(6, "0")}`;

  const pr = await PartsRequest.create({
    requestNumber,
    requestType: data.requestType,
    procurementScenario: data.procurementScenario,
    estimatedLeadTime: data.estimatedLeadTime || defaultLeadTime,
    serviceRequestId: data.serviceRequestId || null,
    customerId: data.customerId || null,
    equipmentId: data.equipmentId || null,
    generatorBrand: data.generatorBrand || "",
    engineModel: data.engineModel || "",
    engineSerialNumber: data.engineSerialNumber || "",
    items: data.items.map((i) => ({ ...i, partId: i.partId || null })),
    status: initialStatus,
    expectedArrivalDate: data.expectedArrivalDate ? new Date(data.expectedArrivalDate) : null,
    requestedBy: req.user._id,
    requestedByRole: req.user.role,
    operationalNotes: data.operationalNotes || "",
    statusHistory: [
      {
        status: initialStatus,
        changedBy: req.user._id,
        changedAt: new Date(),
        note: `Parts request created (${data.procurementScenario})`,
      },
    ],
  });

  await notifyRoles({
    roles: ["super_admin", "generator_manager", "ac_manager"],
    type: "PARTS_REQUEST_CREATED",
    title: `New Parts Request ${requestNumber}`,
    message: `${req.user.name} requested ${data.items.length} part item(s). Est. lead time: ${pr.estimatedLeadTime}.`,
    relatedEntityType: "PartsRequest",
    relatedEntityId: pr._id,
  });

  res.status(201).json({ success: true, partsRequest: pr });
});

export const updatePartsRequestStatus = asyncHandler(async (req, res) => {
  const data = z
    .object({
      status: z.enum(PROCUREMENT_STATUSES),
      expectedArrivalDate: z.string().datetime().optional(),
      estimatedLeadTime: z.string().trim().max(80).optional(),
      note: z.string().trim().max(500).optional(),
    })
    .parse(req.body);

  const pr = await PartsRequest.findById(req.params.id);
  if (!pr) throw new AppError("Parts request not found", 404);
  if (data.status === "Delivered" && pr.deliveredAt) {
    throw new AppError("Parts request has already been delivered", 409);
  }

  // Managers can only update operational statuses (not supplier PO/financial statuses)
  const managerAllowedStatuses = [
    "Requested",
    "Procurement Required",
    "Customer Informed",
    "Delivered",
    "Cancelled",
  ];
  if (req.user.role !== "super_admin" && !managerAllowedStatuses.includes(data.status)) {
    throw new AppError("Forbidden: only Super Admin can set procurement/PO statuses", 403);
  }

  pr.status = data.status;
  if (data.expectedArrivalDate) pr.expectedArrivalDate = new Date(data.expectedArrivalDate);
  if (data.estimatedLeadTime) pr.estimatedLeadTime = data.estimatedLeadTime;
  if (data.status === "Customer Informed") pr.customerInformedAt = new Date();
  if (data.status === "Delivered") {
    pr.deliveredAt = new Date();
    // Deduct stock if linked to catalog parts and not already deducted
    await withOptionalTransaction(async (session) => {
      for (const item of pr.items) {
        if (item.partId) {
          const part = await PartCatalog.findById(item.partId, null, session ? { session } : {});
          if (!part) throw new AppError("Product/part not found", 404);
          await deductStock({
            partId: item.partId,
            quantity: item.quantity,
            useReserved: part.reservedQuantity >= item.quantity,
            referenceType: "PartsRequest",
            referenceId: pr.requestNumber,
            reason: `Delivered via ${pr.requestNumber}`,
            performedBy: req.user._id,
            session,
          });
        }
      }
    });
  }

  pr.statusHistory.push({
    status: data.status,
    changedBy: req.user._id,
    changedAt: new Date(),
    note: data.note || `Status updated to ${data.status}`,
  });
  await pr.save();

  await notifyRoles({
    roles: ["generator_manager", "ac_manager"],
    type: "PROCUREMENT_STATUS_UPDATED",
    title: `Parts Request ${pr.requestNumber} Updated`,
    message: `Status changed to ${data.status}${
      pr.expectedArrivalDate ? ` (ETA: ${pr.expectedArrivalDate.toISOString().slice(0, 10)})` : ""
    }.`,
    relatedEntityType: "PartsRequest",
    relatedEntityId: pr._id,
  });

  res.json({ success: true, partsRequest: pr });
});

// ==================== SUPPLIERS (SUPER ADMIN ONLY) ====================

export const listSuppliers = asyncHandler(async (_req, res) => {
  const suppliers = await Supplier.find().sort({ name: 1 });
  res.json({ success: true, suppliers });
});

export const createSupplier = asyncHandler(async (req, res) => {
  const data = z
    .object({
      name: z.string().trim().min(2).max(140),
      contactPerson: z.string().trim().max(120).optional(),
      phone: z.string().trim().max(30).optional(),
      email: z.string().trim().email().optional().or(z.literal("")),
      address: z.string().trim().max(300).optional(),
      brandsSupplied: z.array(z.string().trim()).optional(),
      paymentTerms: z.string().trim().max(200).optional(),
      notes: z.string().trim().max(500).optional(),
    })
    .parse(req.body);

  const supplier = await Supplier.create(data);
  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: "SUPPLIER_CREATED",
    entityType: "Supplier",
    entityId: supplier._id,
    newValues: { name: supplier.name },
    ip: req.ip || "",
  });
  res.status(201).json({ success: true, supplier });
});

export const updateSupplier = asyncHandler(async (req, res) => {
  const data = z
    .object({
      name: z.string().trim().min(2).max(140).optional(),
      contactPerson: z.string().trim().max(120).optional(),
      phone: z.string().trim().max(30).optional(),
      email: z.string().trim().email().optional().or(z.literal("")),
      address: z.string().trim().max(300).optional(),
      brandsSupplied: z.array(z.string().trim()).optional(),
      paymentTerms: z.string().trim().max(200).optional(),
      notes: z.string().trim().max(500).optional(),
      isActive: z.boolean().optional(),
    })
    .parse(req.body);

  const supplier = await Supplier.findByIdAndUpdate(req.params.id, { $set: data }, { new: true });
  if (!supplier) throw new AppError("Supplier not found", 404);
  res.json({ success: true, supplier });
});

// ==================== SUPPLIER QUOTATIONS (SUPER ADMIN ONLY) ====================

export const listSupplierQuotations = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.partsRequestId) filter.partsRequestId = req.query.partsRequestId;
  const quotations = await SupplierQuotation.find(filter)
    .populate("supplierId", "name phone")
    .populate("partsRequestId", "requestNumber status")
    .sort({ createdAt: -1 });
  res.json({ success: true, quotations });
});

export const createSupplierQuotation = asyncHandler(async (req, res) => {
  const data = z
    .object({
      supplierId: z.string(),
      partsRequestId: z.string().optional(),
      leadTimeDays: z.number().int().min(0).default(2),
      validUntil: z.string().datetime().optional(),
      notes: z.string().trim().max(500).optional(),
      items: z
        .array(
          z.object({
            partId: z.string().optional(),
            partName: z.string().trim().min(1),
            oemPartNumber: z.string().trim().optional(),
            quantity: z.number().int().min(1),
            unitPurchasePrice: z.number().min(0),
          })
        )
        .min(1),
    })
    .parse(req.body);

  const items = data.items.map((i) => ({
    ...i,
    partId: i.partId || null,
    totalPurchasePrice: i.quantity * i.unitPurchasePrice,
  }));
  const totalAmount = items.reduce((s, i) => s + i.totalPurchasePrice, 0);

  const seq = await nextSequence("supplierQuotation");
  const quotationNumber = `SQ-${String(seq).padStart(6, "0")}`;

  const sq = await SupplierQuotation.create({
    quotationNumber,
    supplierId: data.supplierId,
    partsRequestId: data.partsRequestId || null,
    items,
    totalAmount,
    leadTimeDays: data.leadTimeDays,
    validUntil: data.validUntil ? new Date(data.validUntil) : null,
    notes: data.notes || "",
    createdBy: req.user._id,
  });

  if (data.partsRequestId) {
    await PartsRequest.findByIdAndUpdate(data.partsRequestId, {
      $set: { status: "Quotation Received" },
      $push: {
        statusHistory: {
          status: "Quotation Received",
          changedBy: req.user._id,
          changedAt: new Date(),
          note: "Supplier quotation received",
        },
      },
    });
  }

  res.status(201).json({ success: true, quotation: sq });
});

export const selectSupplierQuotation = asyncHandler(async (req, res) => {
  const sq = await SupplierQuotation.findById(req.params.id);
  if (!sq) throw new AppError("Supplier quotation not found", 404);

  if (sq.partsRequestId) {
    await SupplierQuotation.updateMany(
      { partsRequestId: sq.partsRequestId, _id: { $ne: sq._id } },
      { $set: { status: "Rejected" } }
    );
    await PartsRequest.findByIdAndUpdate(sq.partsRequestId, {
      $set: { status: "Approved" },
      $push: {
        statusHistory: {
          status: "Approved",
          changedBy: req.user._id,
          changedAt: new Date(),
          note: "Procurement approved",
        },
      },
    });
  }

  sq.status = "Selected";
  await sq.save();
  res.json({ success: true, quotation: sq });
});

// ==================== PURCHASE ORDERS (SUPER ADMIN ONLY) ====================
// IMPORTANT: Creating a Purchase Order MUST NOT increase inventory.

export const listPurchaseOrders = asyncHandler(async (_req, res) => {
  const orders = await PurchaseOrder.find()
    .populate("supplierId", "name phone")
    .populate("partsRequestId", "requestNumber status")
    .sort({ createdAt: -1 });
  res.json({ success: true, purchaseOrders: orders });
});

export const createPurchaseOrder = asyncHandler(async (req, res) => {
  const data = z
    .object({
      supplierId: z.string(),
      partsRequestId: z.string().optional(),
      supplierQuotationId: z.string().optional(),
      expectedArrivalDate: z.string().datetime().optional(),
      notes: z.string().trim().max(500).optional(),
      items: z
        .array(
          z.object({
            partId: z.string().optional(),
            partName: z.string().trim().min(1),
            oemPartNumber: z.string().trim().optional(),
            quantity: z.number().int().min(1),
            unitPurchasePrice: z.number().min(0),
          })
        )
        .min(1),
    })
    .parse(req.body);

  const items = data.items.map((i) => ({
    ...i,
    partId: i.partId || null,
    receivedQuantity: 0,
    totalPurchasePrice: i.quantity * i.unitPurchasePrice,
  }));
  const totalAmount = items.reduce((s, i) => s + i.totalPurchasePrice, 0);

  const seq = await nextSequence("purchaseOrder");
  const poNumber = `PO-${String(seq).padStart(6, "0")}`;

  const po = await PurchaseOrder.create({
    poNumber,
    supplierId: data.supplierId,
    partsRequestId: data.partsRequestId || null,
    supplierQuotationId: data.supplierQuotationId || null,
    items,
    totalAmount,
    expectedArrivalDate: data.expectedArrivalDate ? new Date(data.expectedArrivalDate) : null,
    status: "PO Issued",
    notes: data.notes || "",
    createdBy: req.user._id,
    approvedBy: req.user._id,
  });

  if (data.partsRequestId) {
    await PartsRequest.findByIdAndUpdate(data.partsRequestId, {
      $set: {
        status: "PO Issued",
        ...(data.expectedArrivalDate ? { expectedArrivalDate: new Date(data.expectedArrivalDate) } : {}),
      },
      $push: {
        statusHistory: {
          status: "PO Issued",
          changedBy: req.user._id,
          changedAt: new Date(),
          note: "Purchase order issued",
        },
      },
    });

    await notifyRoles({
      roles: ["generator_manager", "ac_manager"],
      type: "PROCUREMENT_PO_ISSUED",
      title: "Procurement Ordered",
      message: `Parts order placed.${
        data.expectedArrivalDate
          ? ` Expected arrival: ${new Date(data.expectedArrivalDate).toISOString().slice(0, 10)}.`
          : ""
      }`,
      relatedEntityType: "PartsRequest",
      relatedEntityId: data.partsRequestId,
    });
  }

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: "PO_CREATED",
    entityType: "PurchaseOrder",
    entityId: po.poNumber,
    newValues: { supplierId: data.supplierId, totalAmount },
    ip: req.ip || "",
  });

  res.status(201).json({ success: true, purchaseOrder: po });
});

// ==================== GOODS RECEIVED NOTES (GRN) (SUPER ADMIN ONLY) ====================

export const listGrns = asyncHandler(async (_req, res) => {
  const grns = await GoodsReceivedNote.find()
    .populate("purchaseOrderId", "poNumber")
    .populate("supplierId", "name")
    .sort({ createdAt: -1 });
  res.json({ success: true, grns });
});

export const createAndApproveGrn = asyncHandler(async (req, res) => {
  const data = z
    .object({
      purchaseOrderId: z.string(),
      supplierInvoiceNumber: z.string().trim().max(100).optional(),
      notes: z.string().trim().max(500).optional(),
      approveImmediately: z.boolean().default(true),
      items: z
        .array(
          z.object({
            partId: z.string().optional(),
            partName: z.string().trim().min(1),
            orderedQuantity: z.number().int().min(1),
            receivedQuantity: z.number().int().min(0),
            unitPurchasePrice: z.number().min(0),
          })
        )
        .min(1),
    })
    .parse(req.body);

  const po = await PurchaseOrder.findById(data.purchaseOrderId);
  if (!po) throw new AppError("Purchase Order not found", 404);
  if (po.status === "Cancelled" || po.status === "Received") {
    throw new AppError(`Cannot receive goods for PO in ${po.status} status`, 400);
  }

  const resolvedItems = resolveGrnItems(data.items, po.items);
  const totalPurchaseCost = data.items.reduce(
    (s, i) => s + i.receivedQuantity * i.unitPurchasePrice,
    0
  );

  const seq = await nextSequence("grn");
  const grnNumber = `GRN-${String(seq).padStart(6, "0")}`;

  const result = await withOptionalTransaction(async (session) => {
    const opts = session ? { session } : {};
    const [grn] = await GoodsReceivedNote.create(
      [
        {
          grnNumber,
          purchaseOrderId: po._id,
          supplierId: po.supplierId,
          partsRequestId: po.partsRequestId || null,
          items: resolvedItems.map(({ item }) => item),
          totalPurchaseCost,
          supplierInvoiceNumber: data.supplierInvoiceNumber || "",
          status: data.approveImmediately ? "Approved" : "Draft",
          receivedBy: req.user._id,
          approvedBy: data.approveImmediately ? req.user._id : null,
          notes: data.notes || "",
        },
      ],
      opts
    );

    if (data.approveImmediately) {
      for (const resolvedItem of resolvedItems) {
        const item = resolvedItem.item;
        if (item.partId && item.receivedQuantity > 0) {
          await addStock({
            partId: item.partId,
            quantity: item.receivedQuantity,
            referenceType: "GRN",
            referenceId: grnNumber,
            reason: `Received via ${grnNumber} (PO ${po.poNumber})`,
            performedBy: req.user._id,
            session,
          });
        }
        const poItem = po.items[resolvedItem.purchaseOrderIndex];
        poItem.receivedQuantity = (poItem.receivedQuantity || 0) + item.receivedQuantity;
      }

      const allReceived = po.items.every((pi) => (pi.receivedQuantity || 0) >= pi.quantity);
      po.status = allReceived ? "Received" : "Partially Received";
      await po.save(opts);

      if (po.partsRequestId) {
        const prStatus = allReceived ? "Received" : "Partially Received";
        await PartsRequest.findByIdAndUpdate(
          po.partsRequestId,
          {
            $set: { status: prStatus },
            $push: {
              statusHistory: {
                status: prStatus,
                changedBy: req.user._id,
                changedAt: new Date(),
                note: `Goods received (${grnNumber})`,
              },
            },
          },
          opts
        );
      }
    }

    return grn;
  });

  if (data.approveImmediately) {
    // Operational notification to Manager (NO supplier price/invoice)
    await notifyRoles({
      roles: ["generator_manager", "ac_manager"],
      type: "PARTS_RECEIVED",
      title: "Requested Parts Arrived",
      message: `Parts have arrived in stock (${grnNumber}). Please inform the customer.`,
      relatedEntityType: "PartsRequest",
      relatedEntityId: po.partsRequestId || "",
    });
  }

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: "GRN_CREATED",
    entityType: "GoodsReceivedNote",
    entityId: grnNumber,
    newValues: { poNumber: po.poNumber, totalPurchaseCost, approved: data.approveImmediately },
    ip: req.ip || "",
  });

  res.status(201).json({ success: true, grn: result });
});

// ==================== SUPPLIER PAYMENTS (SUPER ADMIN ONLY) ====================

export const listSupplierPayments = asyncHandler(async (_req, res) => {
  const payments = await SupplierPayment.find()
    .populate("supplierId", "name")
    .populate("purchaseOrderId", "poNumber")
    .populate("grnId", "grnNumber")
    .sort({ createdAt: -1 });
  res.json({ success: true, payments });
});

export const createSupplierPayment = asyncHandler(async (req, res) => {
  const data = z
    .object({
      supplierId: z.string(),
      purchaseOrderId: z.string().optional(),
      grnId: z.string().optional(),
      supplierInvoiceNumber: z.string().trim().max(100).optional(),
      invoiceAmount: z.number().min(0),
      paidAmount: z.number().min(0),
      paymentMethod: z.enum(["Cash", "BankTransfer", "bKash", "Nagad", "Cheque"]).default("BankTransfer"),
      paymentReference: z.string().trim().max(120).optional(),
      notes: z.string().trim().max(500).optional(),
    })
    .parse(req.body);

  if (data.paidAmount > data.invoiceAmount) {
    throw new AppError("Paid amount cannot exceed the supplier invoice amount", 400);
  }

  const dueAmount = Math.max(0, data.invoiceAmount - data.paidAmount);
  const paymentStatus =
    data.paidAmount <= 0 ? "Unpaid" : dueAmount === 0 ? "Paid" : "Partial";

  const seq = await nextSequence("supplierPayment");
  const paymentNumber = `SP-${String(seq).padStart(6, "0")}`;

  const payment = await SupplierPayment.create({
    paymentNumber,
    supplierId: data.supplierId,
    purchaseOrderId: data.purchaseOrderId || null,
    grnId: data.grnId || null,
    supplierInvoiceNumber: data.supplierInvoiceNumber || "",
    invoiceAmount: data.invoiceAmount,
    paidAmount: data.paidAmount,
    dueAmount,
    paymentMethod: data.paymentMethod,
    paymentReference: data.paymentReference || "",
    paymentStatus,
    notes: data.notes || "",
    recordedBy: req.user._id,
  });

  await recordAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: "SUPPLIER_PAYMENT_RECORDED",
    entityType: "SupplierPayment",
    entityId: paymentNumber,
    newValues: { invoiceAmount: data.invoiceAmount, paidAmount: data.paidAmount, paymentStatus },
    ip: req.ip || "",
  });

  res.status(201).json({ success: true, payment });
});
