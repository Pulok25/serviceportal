import { useEffect, useState } from "react";
import { api } from "../../api/client";
import StatusBadge from "../../components/StatusBadge";
import JobAttachmentsPanel from "../../components/portal/JobAttachmentsPanel";

function formatBdt(n) {
  return `৳${Number(n || 0).toLocaleString("en-BD")}`;
}

export default function OwnerConsole() {
  const [financial, setFinancial] = useState(null);
  const [operational, setOperational] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [finRes, opRes, bkRes, invRes] = await Promise.all([
          api("/api/reports/financial"),
          api("/api/reports/operational"),
          api("/api/bookings"),
          api("/api/invoices"),
        ]);
        if (!active) return;
        setFinancial(finRes.report || null);
        setOperational(opRes.report || null);
        setBookings(bkRes.requests || []);
        setInvoices(invRes.invoices || []);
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
      <div>
        <h1 className="text-2xl font-display font-bold text-brand-navy">
          Owner Executive Overview
        </h1>
        <p className="text-sm text-slate-500">
          Business-wide financial &amp; operational visibility across AC and Generator services.
        </p>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading business metrics...</p>
      ) : (
        <>
          {financial && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Financial Summary
              </h2>
              <div className="grid sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="bg-white rounded-2xl border border-surface-border p-4 shadow-sm">
                  <p className="text-xs text-slate-500">Total Invoiced</p>
                  <p className="text-lg font-bold text-brand-navy mt-1">
                    {formatBdt(financial.totalInvoiced)}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-surface-border p-4 shadow-sm">
                  <p className="text-xs text-slate-500">Total Collected</p>
                  <p className="text-lg font-bold text-emerald-700 mt-1">
                    {formatBdt(financial.totalCollected)}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-surface-border p-4 shadow-sm">
                  <p className="text-xs text-slate-500">Customer Due</p>
                  <p className="text-lg font-bold text-amber-700 mt-1">
                    {formatBdt(financial.totalCustomerDue)}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-surface-border p-4 shadow-sm">
                  <p className="text-xs text-slate-500">Purchase Cost (GRN)</p>
                  <p className="text-lg font-bold text-brand-navy mt-1">
                    {formatBdt(financial.totalPurchaseCost)}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-surface-border p-4 shadow-sm">
                  <p className="text-xs text-slate-500">Paid to Suppliers</p>
                  <p className="text-lg font-bold text-slate-800 mt-1">
                    {formatBdt(financial.totalPaidToSuppliers)}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-surface-border p-4 shadow-sm">
                  <p className="text-xs text-slate-500">Supplier Due</p>
                  <p className="text-lg font-bold text-rose-700 mt-1">
                    {formatBdt(financial.totalSupplierDue)}
                  </p>
                </div>
              </div>
            </section>
          )}

          {operational && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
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
                    className="bg-white rounded-2xl border border-surface-border p-4 shadow-sm"
                  >
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="text-lg font-bold text-brand-navy mt-1">{val ?? 0}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-6">
            <div className="bg-white rounded-2xl border border-surface-border shadow-sm overflow-hidden">
              <div className="p-4 border-b border-surface-border flex items-center justify-between">
                <h2 className="text-sm font-bold text-brand-navy">
                  Recent Service Jobs ({bookings.length})
                </h2>
              </div>
              {bookings.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">No service jobs found.</p>
              ) : (
                <ul className="divide-y divide-surface-border max-h-[420px] overflow-y-auto">
                  {bookings.slice(0, 25).map((j) => (
                    <li key={j._id}>
                      <button
                        type="button"
                        onClick={() => openJob(j._id)}
                        className={`w-full text-left p-4 hover:bg-slate-50 ${
                          selectedJob?._id === j._id ? "bg-brand-soft" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-sm font-bold text-brand-navy">
                            {j.requestId}
                          </span>
                          <StatusBadge status={j.status} />
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {j.category} · {j.serviceType} · Tech Earnings:{" "}
                          {formatBdt(j.totalTechnicianEarnings)}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-surface-border shadow-sm p-6 space-y-4">
              {!selectedJob ? (
                <div className="space-y-3">
                  <h2 className="text-sm font-bold text-brand-navy">
                    Recent Invoices ({invoices.length})
                  </h2>
                  {invoices.length === 0 ? (
                    <p className="text-sm text-slate-500">No invoices found.</p>
                  ) : (
                    <ul className="divide-y divide-surface-border text-xs">
                      {invoices.slice(0, 10).map((inv) => (
                        <li key={inv._id} className="py-2.5 flex items-center justify-between gap-2">
                          <div>
                            <span className="font-mono font-bold text-brand-navy">
                              {inv.invoiceNumber || inv._id}
                            </span>
                            <span className="text-slate-500 ml-2">
                              {inv.paymentStatus || inv.status}
                            </span>
                          </div>
                          <span className="font-mono font-semibold text-slate-800">
                            {formatBdt(inv.totalAmount)} (Due {formatBdt(inv.balanceDue)})
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-brand-navy">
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
                  <div className="text-xs text-slate-600 space-y-1">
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
    </div>
  );
}
