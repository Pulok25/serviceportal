import { useEffect, useState } from "react";
import { Download, Eye } from "lucide-react";
import { api } from "../../api/client";
import StatusBadge from "../../components/StatusBadge";
import JobAttachmentsPanel from "../../components/portal/JobAttachmentsPanel";
import InvoicePreviewModal from "../../components/invoice/InvoicePreviewModal";
import { normalizeInvoiceData } from "../../utils/invoiceMapper";
import { downloadInvoicePdf } from "../../utils/invoicePdf";

function formatBdt(n) {
  return `৳${Number(n || 0).toLocaleString("en-BD")}`;
}

export default function OwnerConsole({ initialTab = "financial" }) {
  const [financial, setFinancial] = useState(null);
  const [operational, setOperational] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [publicInfo, setPublicInfo] = useState(null);
  const [previewInvoice, setPreviewInvoice] = useState(null);
  const [selectedJob, setSelectedJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [finRes, opRes, bkRes, invRes, infoRes] = await Promise.all([
          api("/api/reports/financial"),
          api("/api/reports/operational"),
          api("/api/bookings"),
          api("/api/invoices"),
          api("/api/public/info").catch(() => ({ data: null })),
        ]);
        if (!active) return;
        setFinancial(finRes.report || null);
        setOperational(opRes.report || null);
        setBookings(bkRes.requests || []);
        setInvoices(invRes.invoices || []);
        setPublicInfo(infoRes?.data || null);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  // Sidebar items jump to the matching section of this single-page overview.
  useEffect(() => {
    if (loading) return;
    if (initialTab === "invoices") setSelectedJob(null);
    const id = `owner-${initialTab}`;
    requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, [initialTab, loading]);

  async function openJob(id) {
    setError("");
    try {
      const res = await api(`/api/bookings/${id}`);
      setSelectedJob(res.booking);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-ink-muted">Loading business metrics...</p>
      ) : (
        <>
          {financial && (
            <section id="owner-financial" className="space-y-3 scroll-mt-20">
              <h2 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
                Financial Summary
              </h2>
              <div className="grid sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="bg-surface-card rounded-2xl border border-surface-border p-4">
                  <p className="text-xs text-ink-muted">Total Invoiced</p>
                  <p className="text-lg font-bold text-ink-primary mt-1">
                    {formatBdt(financial.totalInvoiced)}
                  </p>
                </div>
                <div className="bg-surface-card rounded-2xl border border-surface-border p-4">
                  <p className="text-xs text-ink-muted">Total Collected</p>
                  <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                    {formatBdt(financial.totalCollected)}
                  </p>
                </div>
                <div className="bg-surface-card rounded-2xl border border-surface-border p-4">
                  <p className="text-xs text-ink-muted">Customer Due</p>
                  <p className="text-lg font-bold text-amber-700 dark:text-amber-300 mt-1">
                    {formatBdt(financial.totalCustomerDue)}
                  </p>
                </div>
                <div className="bg-surface-card rounded-2xl border border-surface-border p-4">
                  <p className="text-xs text-ink-muted">Purchase Cost (GRN)</p>
                  <p className="text-lg font-bold text-ink-primary mt-1">
                    {formatBdt(financial.totalPurchaseCost)}
                  </p>
                </div>
                <div className="bg-surface-card rounded-2xl border border-surface-border p-4">
                  <p className="text-xs text-ink-muted">Paid to Suppliers</p>
                  <p className="text-lg font-bold text-ink-primary mt-1">
                    {formatBdt(financial.totalPaidToSuppliers)}
                  </p>
                </div>
                <div className="bg-surface-card rounded-2xl border border-surface-border p-4">
                  <p className="text-xs text-ink-muted">Supplier Due</p>
                  <p className="text-lg font-bold text-rose-700 dark:text-rose-300 mt-1">
                    {formatBdt(financial.totalSupplierDue)}
                  </p>
                </div>
              </div>
            </section>
          )}

          {operational && (
            <section id="owner-operational" className="space-y-3 scroll-mt-20">
              <h2 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
                Operational KPIs
              </h2>
              <div className="grid sm:grid-cols-4 lg:grid-cols-7 gap-3">
                {[
                  ["Total Jobs", operational.totalRequests],
                  ["Open Jobs", operational.openRequests],
                  ["Completed", operational.completedRequests],
                  ["Emergency", operational.emergencyRequests],
                  ["Pending Parts", operational.partsRequestsPending],
                  ["Active AMC", operational.activeAmcCount],
                  ["Out of Stock", operational.outOfStockCount],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="bg-surface-card rounded-2xl border border-surface-border p-4"
                  >
                    <p className="text-xs text-ink-muted">{label}</p>
                    <p className="text-lg font-bold text-ink-primary mt-1">{val ?? 0}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-6">
            <div id="owner-jobs" className="scroll-mt-20 bg-surface-card rounded-2xl border border-surface-border overflow-hidden">
              <div className="p-4 border-b border-surface-border flex items-center justify-between">
                <h2 className="text-sm font-bold text-ink-primary">
                  Recent Service Jobs ({bookings.length})
                </h2>
              </div>
              {bookings.length === 0 ? (
                <p className="p-6 text-sm text-ink-muted">No service jobs found.</p>
              ) : (
                <ul className="divide-y divide-surface-border max-h-[420px] overflow-y-auto">
                  {bookings.slice(0, 25).map((j) => (
                    <li key={j._id}>
                      <button
                        type="button"
                        onClick={() => openJob(j._id)}
                        className={`w-full text-left p-4 hover:bg-surface-subtle ${
                          selectedJob?._id === j._id ? "bg-brand-soft" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-sm font-bold text-ink-primary">
                            {j.requestId}
                          </span>
                          <StatusBadge status={j.status} />
                        </div>
                        <p className="text-xs text-ink-muted mt-1">
                          {j.category} · {j.serviceType} · Tech Earnings:{" "}
                          {formatBdt(j.totalTechnicianEarnings)}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div id="owner-invoices" className="scroll-mt-20 bg-surface-card rounded-2xl border border-surface-border p-6 space-y-4">
              {!selectedJob ? (
                <div className="space-y-3">
                  <h2 className="text-sm font-bold text-ink-primary">
                    Recent Invoices ({invoices.length})
                  </h2>
                  {invoices.length === 0 ? (
                    <p className="text-sm text-ink-muted">No invoices found.</p>
                  ) : (
                    <ul className="divide-y divide-surface-border text-xs">
                      {invoices.slice(0, 10).map((inv) => {
                        const normalized = normalizeInvoiceData(inv, { publicInfo });
                        return (
                          <li key={inv._id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-mono font-bold text-ink-primary">
                                {inv.invoiceNumber || inv._id}
                              </span>
                              <span className="text-ink-muted ml-2">
                                {inv.paymentStatus || inv.status}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold text-ink-primary">
                                {formatBdt(inv.totalAmount)} (Due {formatBdt(inv.balanceDue)})
                              </span>
                              <button
                                type="button"
                                onClick={() => setPreviewInvoice(inv)}
                                className="btn-secondary !py-1 !px-2.5 !text-[11px]"
                              >
                                <Eye className="w-3 h-3" />
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  downloadInvoicePdf(
                                    normalized,
                                    `${normalized.meta.invoiceNumber}.pdf`
                                  )
                                }
                                className="btn-subtle !py-1 !px-2.5 !text-[11px]"
                              >
                                <Download className="w-3 h-3" />
                                PDF
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-ink-primary">
                      {selectedJob.requestId}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedJob(null)}
                      className="text-xs text-brand hover:underline"
                    >
                      Back to invoices
                    </button>
                  </div>
                  <div className="text-xs text-ink-secondary space-y-1">
                    <p>
                      <strong>Category:</strong> {selectedJob.category} ·{" "}
                      <strong>Status:</strong> {selectedJob.status}
                    </p>
                    {selectedJob.completionReport && (
                      <p>
                        <strong>Technician Earnings:</strong>{" "}
                        {formatBdt(selectedJob.completionReport.totalEarnings)} (Labour{" "}
                        {formatBdt(selectedJob.completionReport.fixedLabourPayment)} + Commission{" "}
                        {formatBdt(selectedJob.completionReport.servicingCommission)} ·{" "}
                        {selectedJob.completionReport.adminApproved ? "Approved" : "Pending Approval"})
                      </p>
                    )}
                  </div>
                  <JobAttachmentsPanel
                    bookingId={selectedJob._id}
                    canEdit={false}
                    beforeInspectionNotes={selectedJob.beforeInspectionNotes || ""}
                    finalCondition={selectedJob.finalCondition || ""}
                    attachments={selectedJob.attachments || []}
                  />
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {previewInvoice && (
        <InvoicePreviewModal
          invoice={previewInvoice}
          publicInfo={publicInfo}
          editable={true}
          onClose={() => setPreviewInvoice(null)}
        />
      )}
    </div>
  );
}
