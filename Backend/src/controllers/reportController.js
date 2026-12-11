import ServiceRequest from "../models/ServiceRequest.js";
import PartCatalog from "../models/PartCatalog.js";
import PartsRequest from "../models/PartsRequest.js";
import MaintenanceSchedule from "../models/MaintenanceSchedule.js";
import AmcContract from "../models/AmcContract.js";
import Invoice from "../models/Invoice.js";
import PurchaseOrder from "../models/PurchaseOrder.js";
import GoodsReceivedNote from "../models/GoodsReceivedNote.js";
import SupplierPayment from "../models/SupplierPayment.js";
import { getManagerCategoryFilter } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const getOperationalReport = asyncHandler(async (req, res) => {
  const scope = getManagerCategoryFilter(req.user);
  const srFilter = { isArchived: false };
  if (scope) srFilter.category = scope;

  const [
    totalRequests,
    openRequests,
    completedRequests,
    emergencyRequests,
    partsRequestsPending,
    activeAmcCount,
    allParts,
    upcomingMaintenance,
  ] = await Promise.all([
    ServiceRequest.countDocuments(srFilter),
    ServiceRequest.countDocuments({
      ...srFilter,
      status: { $in: ["Submitted", "Under Review", "Approved", "Assigned", "Inspecting", "In Progress", "Waiting for Parts", "Pending"] },
    }),
    ServiceRequest.countDocuments({ ...srFilter, status: { $in: ["Completed", "Reviewed", "Closed"] } }),
    ServiceRequest.countDocuments({ ...srFilter, bookingType: "emergency" }),
    PartsRequest.countDocuments({
      status: { $in: ["Requested", "Procurement Required", "RFQ Sent", "PO Issued", "Ordered", "Confirmed"] },
    }),
    AmcContract.countDocuments({ status: "Active" }),
    PartCatalog.find({ isActive: true, ...(scope ? { category: scope } : {}) }).select(
      "name sku brand stockQuantity reservedQuantity"
    ),
    MaintenanceSchedule.countDocuments({
      isArchived: false,
      ...(scope ? { category: scope } : {}),
      nextServiceAt: { $lte: new Date(Date.now() + 14 * 86400000) },
    }),
  ]);

  const outOfStockCount = allParts.filter(
    (p) => Math.max(0, (p.stockQuantity || 0) - (p.reservedQuantity || 0)) === 0
  ).length;

  res.json({
    success: true,
    report: {
      totalRequests,
      openRequests,
      completedRequests,
      emergencyRequests,
      partsRequestsPending,
      activeAmcCount,
      totalActiveProducts: allParts.length,
      outOfStockCount,
      upcomingMaintenanceCount: upcomingMaintenance,
    },
  });
});

export const getFinancialReport = asyncHandler(async (_req, res) => {
  const [invoices, poAgg, grnAgg, spAgg] = await Promise.all([
    Invoice.find({ status: { $ne: "Void" } }).select("totalAmount paidAmount balanceDue status paymentStatus"),
    PurchaseOrder.aggregate([
      { $match: { status: { $ne: "Cancelled" } } },
      { $group: { _id: null, totalPoValue: { $sum: "$totalAmount" }, count: { $sum: 1 } } },
    ]),
    GoodsReceivedNote.aggregate([
      { $match: { status: "Approved" } },
      { $group: { _id: null, totalPurchaseCost: { $sum: "$totalPurchaseCost" }, count: { $sum: 1 } } },
    ]),
    SupplierPayment.aggregate([
      {
        $group: {
          _id: null,
          totalPaidToSuppliers: { $sum: "$paidAmount" },
          totalSupplierDue: { $sum: "$dueAmount" },
        },
      },
    ]),
  ]);

  const totalInvoiced = invoices.reduce((s, i) => s + (i.totalAmount || 0), 0);
  const totalCollected = invoices.reduce((s, i) => s + (i.paidAmount || 0), 0);
  const totalCustomerDue = invoices.reduce((s, i) => s + (i.balanceDue || 0), 0);

  const totalPurchaseCost = grnAgg[0]?.totalPurchaseCost || 0;
  const totalPoValue = poAgg[0]?.totalPoValue || 0;
  const totalPaidToSuppliers = spAgg[0]?.totalPaidToSuppliers || 0;
  const totalSupplierDue = spAgg[0]?.totalSupplierDue || 0;

  res.json({
    success: true,
    report: {
      totalInvoiced,
      totalCollected,
      totalCustomerDue,
      invoiceCount: invoices.length,
      totalPoValue,
      totalPurchaseCost,
      totalPaidToSuppliers,
      totalSupplierDue,
      estimatedGrossMargin: totalInvoiced - totalPurchaseCost,
    },
  });
});
