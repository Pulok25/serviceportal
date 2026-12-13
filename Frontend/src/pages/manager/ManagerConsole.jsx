import { useEffect, useState } from "react";
import { api } from "../../api/client";
import StatusBadge from "../../components/StatusBadge";
import InventoryPanel from "../../components/portal/InventoryPanel";
import ProcurementPanel from "../../components/portal/ProcurementPanel";
import BusinessOpsPanel from "../../components/portal/BusinessOpsPanel";
import TechnicianAvatar from "../../components/portal/TechnicianAvatar";

const TABS = [
  { key: "", label: "All" },
  { key: "Submitted", label: "Visit fee to verify" },
  { key: "Approved", label: "Assign technician" },
  { key: "Inspecting", label: "Awaiting diagnosis" },
  { key: "Quote Sent", label: "Awaiting customer" },
  { key: "Completed", label: "Ready to close" },
];

function Notice({ tone, children }) {
  const cls =
    tone === "error"
      ? "bg-red-50 border-red-200 text-red-700"
      : "bg-emerald-50 border-emerald-200 text-emerald-700";
  return <div role="alert" className={`p-3 rounded-xl border text-sm ${cls}`}>{children}</div>;
}

export default function ManagerConsole() {
  const [workspace, setWorkspace] = useState("requests");
  const [tab, setTab] = useState("");
  const [requests, setRequests] = useState([]);
  const [selected, setSelected] = useState(null);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [assignTech, setAssignTech] = useState("");
  const [reassignReason, setReassignReason] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [reviewRejectReason, setReviewRejectReason] = useState("");
  const [scheduledAtInput, setScheduledAtInput] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [cancelReason, setCancelReason] = useState("");
  const [labour, setLabour] = useState("");
  const [quoteItems, setQuoteItems] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [closeAction, setCloseAction] = useState("close");
  const [reworkReason, setReworkReason] = useState("");

  async function loadList() {
    setLoading(true);
    setError("");
    try {
      const q = tab ? `?status=${encodeURIComponent(tab)}` : "";
      const res = await api(`/api/bookings${q}`);
      setRequests(res.requests);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadList();
  }, [tab]);

  useEffect(() => {
    api("/api/bookings/technicians").then((r) => setTechnicians(r.technicians)).catch(() => {});
    api("/api/catalog/parts").then((r) => setCatalog(r.parts)).catch(() => {});
  }, []);

  async function open(id) {
    setError("");
    setMessage("");
    try {
      const res = await api(`/api/bookings/${id}`);
      setSelected(res.booking);
      setQuoteItems([]);
      setLabour("");
      setReassignReason("");
      setReworkReason("");
      setReviewRejectReason("");
      setDurationMinutes(res.booking.estimatedDurationMinutes || 90);
      setScheduledAtInput(
        res.booking.scheduledAt
          ? new Date(new Date(res.booking.scheduledAt).getTime() - new Date().getTimezoneOffset() * 60000)
              .toISOString()
              .slice(0, 16)
          : ""
      );
    } catch (err) {
      setError(err.message);
    }
  }

  // Runs a manager action, then refreshes the selected request and the list
  async function act(path, body, successText) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await api(`/api/bookings/${selected._id}${path}`, { method: "POST", body });
      setSelected(res.booking);
      setMessage(successText);
      loadList();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function addQuoteLine() {
    setQuoteItems([...quoteItems, { partId: "", quantity: 1 }]);
  }

  function updateQuoteLine(i, patch) {
    setQuoteItems(quoteItems.map((line, idx) => (idx === i ? { ...line, ...patch } : line)));
  }

  const s = selected?.status;
  const payStatus = selected?.visitFeePayment?.status;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-brand-navy">Manager console</h1>
          <p className="text-sm text-slate-500">Operational management, service jobs, stock, and customer billing.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { key: "requests", label: "Service Jobs" },
            { key: "inventory", label: "Products & Stock" },
            { key: "procurement", label: "Parts Requests" },
            { key: "operations", label: "Customers, Quotes, AMC & Reports" },
          ].map((w) => (
            <button
              key={w.key}
              type="button"
              onClick={() => setWorkspace(w.key)}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition ${
                workspace === w.key
                  ? "bg-ink-primary text-white border-ink-primary"
                  : "bg-white text-ink-secondary border-surface-border hover:border-ink-primary"
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      {workspace === "inventory" && <InventoryPanel role="generator_manager" />}
      {workspace === "procurement" && <ProcurementPanel role="generator_manager" />}
      {workspace === "operations" && <BusinessOpsPanel role="generator_manager" />}

      {workspace === "requests" && (
        <>
          <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              tab === t.key
                ? "bg-brand text-white border-brand"
                : "bg-white text-slate-700 border-surface-border hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-6">
        <div className="bg-white rounded-2xl border border-surface-border shadow-sm overflow-hidden">
          {loading ? (
            <p className="p-6 text-sm text-slate-500">Loading requests...</p>
          ) : requests.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No requests in this view.</p>
          ) : (
            <ul className="divide-y divide-surface-border">
              {requests.map((r) => (
                <li key={r._id}>
                  <button
                    onClick={() => open(r._id)}
                    className={`w-full text-left p-4 hover:bg-slate-50 ${
                      selected?._id === r._id ? "bg-brand-soft" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-brand-navy">{r.requestId}</span>
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {r.serviceType} · {r.bookingType}
                      {r.bookingType === "emergency" && (
                        <span className="ml-1.5 text-red-600 font-semibold">EMERGENCY</span>
                      )}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-surface-border shadow-sm p-6 space-y-5">
          {error && <Notice tone="error">{error}</Notice>}
          {message && <Notice>{message}</Notice>}

          {!selected && <p className="text-sm text-slate-500">Select a request to act on it.</p>}

          {selected && (
            <>
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-brand-navy">{selected.requestId}</span>
                <StatusBadge status={s} />
              </div>
              <p className="text-sm text-slate-600">
                Visit fee: {selected.visitFeePayment?.trxId ? `TrxID ${selected.visitFeePayment.trxId}` : "not submitted"}
                {payStatus ? ` (${payStatus})` : ""}
              </p>

              {s === "Submitted" && payStatus === "pending_verification" && (
                <div className="space-y-3 border-t border-surface-border pt-4">
                  <button
                    disabled={busy}
                    onClick={() => act("/verify-payment", { status: "verified" }, "Visit fee verified.")}
                    className="px-4 py-2 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover disabled:opacity-50"
                  >
                    Verify payment
                  </button>
                  <div className="flex gap-2">
                    <input
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Rejection reason"
                      className="flex-1 px-3 py-2 rounded-xl border border-surface-border text-sm"
                    />
                    <button
                      disabled={busy || !rejectReason}
                      onClick={() =>
                        act("/verify-payment", { status: "rejected", rejectionReason: rejectReason }, "Payment rejected.")
                      }
                      className="px-4 py-2 rounded-xl border border-red-200 text-red-700 text-sm font-semibold disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              )}

              {s === "Submitted" && (
                <div className="border-t border-surface-border pt-4">
                  <button
                    disabled={busy}
                    onClick={() => act("/review", { action: "under_review" }, "Marked under review.")}
                    className="px-4 py-2 rounded-xl border border-surface-border text-sm font-semibold hover:bg-slate-50"
                  >
                    Mark under review
                  </button>
                </div>
              )}

              {(s === "Under Review" || s === "Submitted") && (
                <div className="space-y-3 border-t border-surface-border pt-4">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="block text-xs font-semibold text-slate-600">
                      Scheduled time
                      <input
                        type="datetime-local"
                        value={scheduledAtInput}
                        onChange={(e) => setScheduledAtInput(e.target.value)}
                        className="mt-1 w-full px-3 py-2 rounded-xl border border-surface-border text-sm"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-600">
                      Est. duration (mins)
                      <input
                        type="number"
                        min={15}
                        max={480}
                        value={durationMinutes}
                        onChange={(e) => setDurationMinutes(Number(e.target.value))}
                        className="mt-1 w-full px-3 py-2 rounded-xl border border-surface-border text-sm"
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      disabled={busy || payStatus !== "verified"}
                      onClick={() =>
                        act(
                          "/review",
                          {
                            action: "approve",
                            ...(scheduledAtInput
                              ? { scheduledAt: new Date(scheduledAtInput).toISOString() }
                              : {}),
                            estimatedDurationMinutes: Number(durationMinutes) || 90,
                          },
                          "Request approved."
                        )
                      }
                      className="px-4 py-2 rounded-xl bg-brand text-white text-sm font-semibold disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <p className="text-xs text-slate-500">Approval needs a verified visit fee.</p>
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={reviewRejectReason}
                      onChange={(e) => setReviewRejectReason(e.target.value)}
                      placeholder="Request rejection reason"
                      className="flex-1 px-3 py-2 rounded-xl border border-surface-border text-sm"
                    />
                    <button
                      disabled={busy || !reviewRejectReason.trim()}
                      onClick={() =>
                        act(
                          "/review",
                          { action: "reject", reason: reviewRejectReason.trim() },
                          "Request rejected."
                        )
                      }
                      className="px-4 py-2 rounded-xl border border-red-200 text-red-700 text-sm font-semibold disabled:opacity-50"
                    >
                      Reject request
                    </button>
                  </div>
                </div>
              )}

              {(s === "Approved" || s === "Assigned") && (
                <div className="space-y-3 border-t border-surface-border pt-4">
                  <label className="block text-xs font-semibold text-slate-600">
                    Technician
                    <select
                      value={assignTech}
                      onChange={(e) => setAssignTech(e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-surface-border text-sm"
                    >
                      <option value="">Select a technician</option>
                      {technicians.map((t) => (
                        <option key={t._id} value={t._id}>
                          {t.name} ({t.techAvailability})
                        </option>
                      ))}
                    </select>
                  </label>
                  {assignTech && (() => {
                    const chosen = technicians.find((t) => t._id === assignTech);
                    return chosen ? (
                      <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-surface-muted border border-surface-border text-xs">
                        <TechnicianAvatar technician={chosen} size="sm" />
                        <div>
                          <div className="font-semibold text-ink-primary">{chosen.name}</div>
                          <div className="text-ink-secondary">
                            {chosen.techAvailability} · {(chosen.techQualifications || []).join(", ")}
                          </div>
                        </div>
                      </div>
                    ) : null;
                  })()}
                  {s === "Assigned" && (
                    <input
                      value={reassignReason}
                      onChange={(e) => setReassignReason(e.target.value)}
                      placeholder="Reassignment reason (required)"
                      className="w-full px-3 py-2 rounded-xl border border-surface-border text-sm"
                    />
                  )}
                  <button
                    disabled={busy || !assignTech || (s === "Assigned" && !reassignReason.trim())}
                    onClick={() =>
                      act(
                        "/assign",
                        {
                          technicianId: assignTech,
                          ...(s === "Assigned" ? { reason: reassignReason.trim() } : {}),
                        },
                        s === "Assigned" ? "Technician reassigned." : "Technician assigned."
                      )
                    }
                    className="px-4 py-2 rounded-xl bg-brand text-white text-sm font-semibold disabled:opacity-50"
                  >
                    {s === "Assigned" ? "Reassign" : "Assign"}
                  </button>
                </div>
              )}

              {s === "Inspecting" && (
                <p className="text-sm text-slate-600 border-t border-surface-border pt-4">
                  Waiting for the technician's diagnosis report.
                </p>
              )}

              {(s === "Inspecting" || s === "Quote Sent") && (
                <div className="space-y-3 border-t border-surface-border pt-4">
                  <h3 className="text-sm font-bold text-brand-navy">Quotation</h3>
                  {quoteItems.map((line, i) => (
                    <div key={i} className="flex gap-2">
                      <select
                        value={line.partId}
                        onChange={(e) => updateQuoteLine(i, { partId: e.target.value })}
                        className="flex-1 px-3 py-2 rounded-xl border border-surface-border text-sm"
                      >
                        <option value="">Select original part</option>
                        {catalog.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.name} · {p.brand} · {p.unitPrice} BDT
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={line.quantity}
                        onChange={(e) => updateQuoteLine(i, { quantity: Number(e.target.value) })}
                        className="w-20 px-3 py-2 rounded-xl border border-surface-border text-sm"
                      />
                    </div>
                  ))}
                  <button onClick={addQuoteLine} className="text-xs font-semibold text-brand">
                    + Add part
                  </button>
                  <label className="block text-xs font-semibold text-slate-600">
                    Labour charge (BDT)
                    <input
                      type="number"
                      min={0}
                      value={labour}
                      onChange={(e) => setLabour(e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-surface-border text-sm"
                    />
                  </label>
                  <button
                    disabled={busy || labour === "" || quoteItems.some((l) => !l.partId)}
                    onClick={() =>
                      act(
                        "/quotation",
                        { items: quoteItems, labourCharge: Number(labour) },
                        "Quotation sent to customer."
                      )
                    }
                    className="px-4 py-2 rounded-xl bg-brand text-white text-sm font-semibold disabled:opacity-50"
                  >
                    Send quotation
                  </button>
                </div>
              )}

              {s === "Completed" && (
                <div className="space-y-3 border-t border-surface-border pt-4">
                  <select
                    value={closeAction}
                    onChange={(e) => setCloseAction(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-surface-border text-sm"
                  >
                    <option value="close">Close job</option>
                    <option value="rework">Send back for rework</option>
                  </select>
                  {closeAction === "rework" && (
                    <input
                      value={reworkReason}
                      onChange={(e) => setReworkReason(e.target.value)}
                      placeholder="Rework reason (required)"
                      className="w-full px-3 py-2 rounded-xl border border-surface-border text-sm"
                    />
                  )}
                  <button
                    disabled={busy || (closeAction === "rework" && !reworkReason.trim())}
                    onClick={() =>
                      act(
                        "/close",
                        {
                          action: closeAction,
                          ...(closeAction === "rework" ? { reason: reworkReason.trim() } : {}),
                        },
                        "Job updated."
                      )
                    }
                    className="px-4 py-2 rounded-xl bg-brand text-white text-sm font-semibold disabled:opacity-50"
                  >
                    Confirm
                  </button>
                </div>
              )}

              {["Submitted", "Under Review", "Approved", "Assigned"].includes(s) && (
                <div className="flex gap-2 border-t border-surface-border pt-4">
                  <input
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Cancellation reason"
                    className="flex-1 px-3 py-2 rounded-xl border border-surface-border text-sm"
                  />
                  <button
                    disabled={busy || !cancelReason}
                    onClick={() => act("/cancel", { reason: cancelReason }, "Request cancelled.")}
                    className="px-4 py-2 rounded-xl border border-red-200 text-red-700 text-sm font-semibold disabled:opacity-50"
                  >
                    Cancel request
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
        </>
      )}
    </div>
  );
}
