import { z } from "zod";
import Quotation from "../models/Quotation.js";
import PartCatalog from "../models/PartCatalog.js";
import { nextSequence } from "../models/Counter.js";
import { getSystemSettings } from "../services/settingsService.js";
import { reserveStock, withOptionalTransaction } from "../services/inventoryService.js";
import { notifyRoles, notifyUser } from "../services/notificationService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";

export const listQuotations = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role === "customer") {
    filter.customerId = req.user._id;
  }
  if (req.query.status) filter.status = req.query.status;

  const quotations = await Quotation.find(filter)
    .populate("customerId", "name email phone")
    .populate("requestId", "requestId status category")
    .sort({ createdAt: -1 });
  res.json({ success: true, quotations });
});

export const requestQuotation = asyncHandler(async (req, res) => {
  const data = z
    .object({
      quotationType: z.enum(["parts", "service", "combined"]).default("parts"),
      items: z
        .array(
          z.object({
            partId: z.string().optional(),
            name: z.string().trim().min(1),
            quantity: z.number().int().min(1),
          })
        )
        .default([]),
      notes: z.string().trim().max(1500).optional(),
    })
    .parse(req.body);

  const resolvedItems = [];
  for (const item of data.items) {
    let unitPrice = 0;
    let name = item.name;
    if (item.partId) {
      const part = await PartCatalog.findById(item.partId);
      if (part) {
        unitPrice = part.unitPrice;
        name = part.name;
      }
    }
    resolvedItems.push({
      partId: item.partId || null,
      name,
      quantity: item.quantity,
      unitPrice,
    });
  }

  const seq = await nextSequence("quotation");
  const quotationNumber = `QT-${String(seq).padStart(6, "0")}`;

  const quotation = await Quotation.create({
    quotationNumber,
    quotationType: data.quotationType,
    customerId: req.user._id,
    items: resolvedItems,
    notes: data.notes || "",
    status: "requested",
  });

  await notifyRoles({
    roles: ["generator_manager", "ac_manager", "super_admin"],
    type: "QUOTATION_REQUESTED",
    title: `Quotation Request ${quotationNumber}`,
    message: `${req.user.name} requested a ${data.quotationType} quotation.`,
    relatedEntityType: "Quotation",
    relatedEntityId: quotation._id,
  });

  res.status(201).json({ success: true, quotation });
});

export const createQuotation = asyncHandler(async (req, res) => {
  const data = z
    .object({
      customerId: z.string(),
      quotationType: z.enum(["parts", "service", "combined"]).default("combined"),
      items: z
        .array(
          z.object({
            partId: z.string().optional(),
            name: z.string().trim().min(1),
            quantity: z.number().int().min(1),
            unitPrice: z.number().min(0).optional(),
          })
        )
        .default([]),
      headTechnicianCharge: z.number().min(0).optional(),
      labourCharge: z.number().min(0).optional(),
      transportationCost: z.number().min(0).default(0),
      otherCharges: z.number().min(0).default(0),
      notes: z.string().trim().max(1500).optional(),
    })
    .parse(req.body);

  const settings = await getSystemSettings();
  const defaultHeadTech =
    data.quotationType === "parts" ? 0 : settings.headTechnicianCharge ?? 1000;
  const defaultLabour =
    data.quotationType === "parts" ? 0 : settings.labourCharge ?? 800;

  const headTechnicianCharge = data.headTechnicianCharge ?? defaultHeadTech;
  const labourCharge = data.labourCharge ?? defaultLabour;

  const items = [];
  let partsTotal = 0;
  for (const item of data.items) {
    let unitPrice = item.unitPrice ?? 0;
    let name = item.name;
    if (item.partId) {
      const part = await PartCatalog.findById(item.partId);
      if (!part) throw new AppError("Part not found in catalog", 404);
      unitPrice = item.unitPrice ?? part.unitPrice;
      name = part.name;
    }
    items.push({
      partId: item.partId || null,
      name,
      quantity: item.quantity,
      unitPrice,
    });
    partsTotal += unitPrice * item.quantity;
  }

  const totalAmount =
    partsTotal +
    headTechnicianCharge +
    labourCharge +
    data.transportationCost +
    data.otherCharges;

  const seq = await nextSequence("quotation");
  const quotationNumber = `QT-${String(seq).padStart(6, "0")}`;

  const quotation = await Quotation.create({
    quotationNumber,
    quotationType: data.quotationType,
    customerId: data.customerId,
    preparedBy: req.user._id,
    items,
    headTechnicianCharge,
    labourCharge,
    transportationCost: data.transportationCost,
    otherCharges: data.otherCharges,
    totalAmount,
    notes: data.notes || "",
    status: "sent",
  });

  await notifyUser({
    userId: data.customerId,
    type: "QUOTATION_SENT",
    title: `Quotation ${quotationNumber} Ready`,
    message: `A quotation (${quotationNumber}) for ৳${totalAmount} has been sent to you.`,
    relatedEntityType: "Quotation",
    relatedEntityId: quotation._id,
  });

  res.status(201).json({ success: true, quotation });
});

export const decideStandaloneQuotation = asyncHandler(async (req, res) => {
  const { decision } = z.object({ decision: z.enum(["accept", "decline"]) }).parse(req.body);
  const quotation = await Quotation.findOne({ _id: req.params.id, customerId: req.user._id });
  if (!quotation) throw new AppError("Quotation not found", 404);
  if (quotation.status !== "sent") {
    throw new AppError("Only sent quotations can be accepted or declined", 400);
  }

  if (decision === "accept") {
    await withOptionalTransaction(async (session) => {
      for (const item of quotation.items) {
        if (item.partId) {
          const part = await PartCatalog.findById(item.partId, null, session ? { session } : {});
          if (part && part.availableStock >= item.quantity) {
            await reserveStock({
              partId: item.partId,
              quantity: item.quantity,
              referenceType: "Quotation",
              referenceId: quotation.quotationNumber || quotation._id,
              reason: `Reserved for quotation ${quotation.quotationNumber || quotation._id}`,
              performedBy: req.user._id,
              session,
            });
          }
        }
      }
    });
    quotation.status = "accepted";
  } else {
    quotation.status = "declined";
  }

  quotation.decidedAt = new Date();
  await quotation.save();

  await notifyRoles({
    roles: ["generator_manager", "ac_manager", "super_admin"],
    type: "QUOTATION_DECIDED",
    title: `Quotation ${quotation.quotationNumber || ""} ${quotation.status}`,
    message: `Customer ${quotation.status} quotation ${quotation.quotationNumber || ""}.`,
    relatedEntityType: "Quotation",
    relatedEntityId: quotation._id,
  });

  res.json({ success: true, quotation });
});
