import { Router } from "express";
import { getSystemSettings } from "../services/settingsService.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const publicRouter = Router();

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
