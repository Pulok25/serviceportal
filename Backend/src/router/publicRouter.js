import { Router } from "express";
import { z } from "zod";
import PartCatalog from "../models/PartCatalog.js";
import ProductInquiry from "../models/ProductInquiry.js";
import { nextSequence } from "../models/Counter.js";
import { getSystemSettings } from "../services/settingsService.js";
import { notifyRoles } from "../services/notificationService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/errors.js";

const publicRouter = Router();

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// GET /api/public/products — Public product catalog for Visitors (NO prices or internal fields)
publicRouter.get(
  "/products",
  asyncHandler(async (req, res) => {
    const filter = { isActive: true };
    if (req.query.category && ["AC", "Generator"].includes(req.query.category)) {
      filter.category = req.query.category;
    }
    if (req.query.brand) {
      filter.brand = { $regex: escapeRegex(String(req.query.brand).trim()), $options: "i" };
    }
    if (req.query.q) {
      const q = escapeRegex(String(req.query.q).trim());
      filter.$or = [
        { name: { $regex: q, $options: "i" } },
        { brand: { $regex: q, $options: "i" } },
        { oemPartNumber: { $regex: q, $options: "i" } },
        { modelNumber: { $regex: q, $options: "i" } },
      ];
    }

    const parts = await PartCatalog.find(filter)
      .select(
        "-unitPrice -importerName -batchNumber"
      )
      .sort({ category: 1, name: 1 });

    const products = parts.map((p) => {
      const obj = p.toJSON();
      delete obj.unitPrice;
      delete obj.importerName;
      delete obj.batchNumber;
      return obj;
    });

    res.json({ success: true, products });
  })
);

publicRouter.get(
  "/products/:id",
  asyncHandler(async (req, res) => {
    const part = await PartCatalog.findOne({ _id: req.params.id, isActive: true }).select(
      "-unitPrice -importerName -batchNumber"
    );
    if (!part) throw new AppError("Product not found", 404);
    const product = part.toJSON();
    delete product.unitPrice;
    delete product.importerName;
    delete product.batchNumber;
    res.json({ success: true, product });
  })
);

// POST /api/public/inquiries — Visitor/Customer product or service inquiry
publicRouter.post(
  "/inquiries",
  asyncHandler(async (req, res) => {
    const data = z
      .object({
        name: z.string().trim().min(2).max(120),
        phone: z.string().trim().min(7).max(30),
        email: z.string().trim().email().optional().or(z.literal("")),
        partId: z.string().optional(),
        partName: z.string().trim().max(150).optional(),
        generatorBrand: z.string().trim().max(100).optional(),
        engineModel: z.string().trim().max(100).optional(),
        message: z.string().trim().min(5).max(2000),
      })
      .parse(req.body);

    const seq = await nextSequence("productInquiry");
    const inquiryNumber = `INQ-${String(seq).padStart(6, "0")}`;

    const inquiry = await ProductInquiry.create({
      inquiryNumber,
      name: data.name,
      phone: data.phone,
      email: data.email || "",
      partId: data.partId || null,
      partName: data.partName || "",
      generatorBrand: data.generatorBrand || "",
      engineModel: data.engineModel || "",
      message: data.message,
    });

    await notifyRoles({
      roles: ["super_admin", "generator_manager", "ac_manager"],
      type: "PRODUCT_INQUIRY",
      title: `New Inquiry ${inquiryNumber}`,
      message: `${data.name} (${data.phone}) submitted a product/parts inquiry.`,
      relatedEntityType: "ProductInquiry",
      relatedEntityId: inquiry._id,
    });

    res.status(201).json({ success: true, inquiry });
  })
);

// GET /api/public/info — Non-sensitive public information (FR-53, FR-76)
publicRouter.get(
  "/info",
  asyncHandler(async (_req, res) => {
    const settings = await getSystemSettings();
    res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    res.json({
      success: true,
      data: {
        operatorName: settings.operatorName,
        coverageArea: "Dhaka Metropolitan Area",
        scheduledVisitFee: settings.scheduledVisitFee,
        emergencyVisitFee: settings.emergencyVisitFee,
        emergencyHours: {
          start: settings.emergencyStartHour,
          end: settings.emergencyEndHour,
          timezone: "Asia/Dhaka",
        },
        whatsappNumber: settings.whatsappNumber,
        paymentNumber: settings.paymentNumber,
        companyCancelRefundDays: settings.companyCancelRefundDays,
        labourWarrantyMonths: settings.labourWarrantyMonths,
        agreementVersion: settings.agreementVersion,
        privacyVersion: settings.privacyVersion,
        legalPlaceholders: {
          cancellationAfterAssignedFee: settings.cancellationAfterAssignedFee,
          noShowRescheduleException: settings.noShowRescheduleException,
          importerWarrantyTerms: settings.importerWarrantyTerms,
          retentionPeriod: settings.retentionPeriod,
          liabilityClause: settings.liabilityClause,
        },
        indicativePricing: {
          AC: [
            {
              service: "Installation & Commissioning",
              details: "Split / Inverter / Cassette AC mounting, piping & pressure test",
              approxPriceBdt: "2,500 – 6,500",
            },
            {
              service: "Routine Servicing & Deep Cleaning",
              details: "Filter, coil jet-wash, drain line flush & performance check",
              approxPriceBdt: "1,000 – 2,200",
            },
            {
              service: "Repair & Fault Diagnosis",
              details: "PCB, compressor, capacitor, refrigerant leak & sensor repair",
              approxPriceBdt: "1,500 – 12,000+",
            },
            {
              service: "Technical Inspection",
              details: "Comprehensive health check before purchase or seasonal use",
              approxPriceBdt: "500 (Visit Fee)",
            },
          ],
          Generator: [
            {
              service: "Installation & ATS Setup",
              details: "Diesel/Gas generator placement, exhaust, earthing & ATS wiring",
              approxPriceBdt: "8,000 – 35,000+",
            },
            {
              service: "Routine Servicing & Lube Oil",
              details: "Oil & filter change, coolant check, belt & battery inspection",
              approxPriceBdt: "2,500 – 9,500",
            },
            {
              service: "Repair & Overhaul",
              details: "Alternator, AVR, fuel injector, starter & control panel repair",
              approxPriceBdt: "3,500 – 45,000+",
            },
            {
              service: "Generator Load Test",
              details: "Controlled electrical load bank test to verify kVA capacity",
              approxPriceBdt: "4,000 – 12,000",
            },
          ],
        },
      },
    });
  })
);

export default publicRouter;
