import { useEffect, useState, useMemo } from "react";
import {
  Wrench,
  Clock,
  CheckCircle2,
  AlertCircle,
  Search,
  Filter,
  FileText,
  UserCheck,
  Calendar,
  DollarSign,
  Activity,
  TrendingUp,
  RefreshCw,
  Plus,
  X,
  ChevronRight,
  ShieldAlert,
} from "lucide-react";
import { api } from "../../api/client";
import { paymentStatusLabel } from "../../config/labels";
import StatusBadge from "../../components/StatusBadge";
import InventoryPanel from "../../components/portal/InventoryPanel";
import ProcurementPanel from "../../components/portal/ProcurementPanel";
import BusinessOpsPanel from "../../components/portal/BusinessOpsPanel";
import TechnicianAvatar from "../../components/portal/TechnicianAvatar";
import JobAttachmentsPanel from "../../components/portal/JobAttachmentsPanel";
import BentoCard from "../../components/ui/BentoCard";
import StatCard from "../../components/ui/StatCard";

function Notice({ tone, children }) {
  const cls =
    tone === "error"
      ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300"
      : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300";
  return (
    <div role="alert" className={`p-3.5 rounded-2xl border text-sm font-medium ${cls}`}>
      {children}
    </div>
  );
}

function formatBdt(value) {
  const num = Number(value || 0);
  return `৳ ${num.toLocaleString("en-US")}`;
}

export default function ManagerConsole({
  initialWorkspace = "requests",
  onWorkspaceChange,
  initialJobTab = "",
  onJobTabChange,
  jobTabs = [],
}) {
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [tab, setTab] = useState(initialJobTab);
  const [requests, setRequests] = useState([]);
  const [selected, setSelected] = useState(null);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [assignTech, setAssignTech] = useState("");
  const [reassignReason, setReassignReason] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [reviewRejectReason, setReviewRejectReason] = useState("");
  const [scheduledAtInput, setScheduledAtInput] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [cancelReason, setCancelReason] = useState("");
  const [labour, setLabour] = useState("");
  const [headTechnicianCharge, setHeadTechnicianCharge] = useState("");
  const [transportationCost, setTransportationCost] = useState("");
  const [otherCharges, setOtherCharges] = useState("");
  const [quotationNotes, setQuotationNotes] = useState("");
  const [quoteItems, setQuoteItems] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [closeAction, setCloseAction] = useState("close");
  const [reworkReason, setReworkReason] = useState("");

  useEffect(() => {
    if (initialWorkspace) {
      setWorkspace(initialWorkspace);
    }
  }, [initialWorkspace]);

  async function loadList() {
    setLoading(true);
    setError("");
    try {
      const q = tab ? `?status=${encodeURIComponent(tab)}` : "";
      const res = await api(`/api/bookings${q}`);
      setRequests(res.requests || []);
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
    if (onWorkspaceChange) onWorkspaceChange(workspace);
  }, [workspace, onWorkspaceChange]);

  useEffect(() => {
    if (onJobTabChange) onJobTabChange(tab);
  }, [tab, onJobTabChange]);

  useEffect(() => {
    api("/api/bookings/technicians")
      .then((r) => setTechnicians(r.technicians || []))
      .catch(() => {});
    api("/api/catalog/parts")
      .then((r) => setCatalog(r.parts || []))
      .catch(() => {});
  }, []);

  async function open(id) {
    setError("");
    setMessage("");
    try {
      const res = await api(`/api/bookings/${id}`);
      setSelected(res.booking);
      setQuoteItems([]);
      setLabour("");
      setHeadTechnicianCharge("");
      setTransportationCost("");
      setOtherCharges("");
      setQuotationNotes("");
      setReassignReason("");
      setReworkReason("");
      setReviewRejectReason("");
      setDurationMinutes(res.booking.estimatedDurationMinutes || 90);
      setScheduledAtInput(
        res.booking.scheduledAt
          ? new Date(
              new Date(res.booking.scheduledAt).getTime() -
                new Date().getTimezoneOffset() * 60000
            )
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
      const res = await api(`/api/bookings/${selected._id}${path}`, {
        method: "POST",
        body,
      });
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
    setQuoteItems(
      quoteItems.map((line, idx) => (idx === i ? { ...line, ...patch } : line))
    );
  }

  const s = selected?.status;
  const payStatus = selected?.visitFeePayment?.status;

  // Compute metrics
  const metrics = useMemo(() => {
    const total = requests.length;
    let pending = 0;
    let active = 0;
    let completed = 0;
    let emergency = 0;
    let acCount = 0;
    let genCount = 0;

    requests.forEach((r) => {
      if (r.bookingType === "emergency") emergency++;
      if (r.category === "AC") acCount++;
      else if (r.category === "Generator") genCount++;

      const st = r.status?.toLowerCase() || "";
      if (st.includes("submitted") || st.includes("review")) {
        pending++;
      } else if (
        st.includes("approved") ||
        st.includes("assigned") ||
        st.includes("inspecting") ||
        st.includes("quote") ||
        st.includes("progress")
      ) {
        active++;
      } else if (st.includes("completed") || st.includes("closed")) {
        completed++;
      }
    });

    return { total, pending, active, completed, emergency, acCount, genCount };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    if (!searchQuery.trim()) return requests;
    const q = searchQuery.toLowerCase();
    return requests.filter(
      (r) =>
        r.requestId?.toLowerCase().includes(q) ||
        r.serviceType?.toLowerCase().includes(q) ||
        r.customerId?.name?.toLowerCase().includes(q) ||
        r.category?.toLowerCase().includes(q)
    );
  }, [requests, searchQuery]);

  const technicianPerformance = useMemo(
    () =>
      technicians
        .map((technician) => ({
          ...technician,
          counts: technician.jobCounts || { assigned: 0, active: 0, completed: 0, total: 0 },
        }))
        .sort((a, b) => b.counts.completed - a.counts.completed),
    [technicians]
  );

  const isJobsWorkspace = workspace === "jobs" || workspace === "requests";

  return (
    <div className="space-y-6">
      {workspace === "inventory" && <InventoryPanel role="generator_manager" />}
      {workspace === "procurement" && <ProcurementPanel role="generator_manager" />}
      {workspace === "operations" && <BusinessOpsPanel role="generator_manager" />}

      {isJobsWorkspace && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-ink-primary">
                Service Operations
              </h2>
              <p className="text-sm text-ink-secondary mt-1">
                Review, dispatch, and track service work across your teams.
              </p>
            </div>
            <span className="inline-flex items-center gap-2 self-start sm:self-auto px-3 py-1.5 rounded-xl bg-pastel-mint text-emerald-800 dark:text-emerald-200 text-xs font-semibold">
              <Activity className="w-4 h-4" />
              {metrics.active} active jobs
            </span>
          </div>

          <div className="rounded-2xl bg-pastel-lavender/70 border border-surface-border px-4 py-3 flex items-center gap-3 text-sm text-ink-primary">
            <span className="w-9 h-9 rounded-xl bg-surface-card border border-surface-border flex items-center justify-center shrink-0 text-brand">
              <Wrench className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              Dispatch desk <span className="text-ink-secondary">· Review incoming jobs and select a request to manage its workflow.</span>
            </span>
          </div>

          {/* Main 3-column bento grid matching Admin layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Column 1: Stacked metric cards (lg:col-span-3) */}
            <div className="lg:col-span-3 space-y-3">
              <StatCard
                label="Total Service Jobs"
                value={metrics.total}
                subtext={`${metrics.emergency} emergency request${metrics.emergency === 1 ? "" : "s"}`}
                icon={Wrench}
                tone="brand"
              />

              <StatCard
                label="Action Required"
                value={metrics.pending}
                subtext="Needs review or approval"
                icon={AlertCircle}
                tone="warning"
              />

              <StatCard
                label="Active Operations"
                value={metrics.active}
                subtext="Assigned or in inspection"
                icon={Activity}
                tone="default"
              />

              <StatCard
                label="Completed Jobs"
                value={metrics.completed}
                subtext="Ready for final closure"
                icon={CheckCircle2}
                tone="success"
              />

              {/* Category Distribution Mini Card */}
              <BentoCard variant="amber" className="p-5">
                <h4 className="text-xs font-semibold text-ink-muted uppercase tracking-wider mb-3">
                  Service Category Split
                </h4>
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-ink-secondary">Air Conditioning</span>
                      <span className="font-semibold text-ink-primary">
                        {metrics.acCount} ({metrics.total > 0 ? Math.round((metrics.acCount / metrics.total) * 100) : 0}%)
                      </span>
                    </div>
                    <div className="h-1.5 bg-surface-subtle rounded-full overflow-hidden">
                      <div
                        className="h-full bg-brand rounded-full transition-all duration-500"
                        style={{
                          width: `${metrics.total > 0 ? (metrics.acCount / metrics.total) * 100 : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-ink-secondary">Generators</span>
                      <span className="font-semibold text-ink-primary">
                        {metrics.genCount} ({metrics.total > 0 ? Math.round((metrics.genCount / metrics.total) * 100) : 0}%)
                      </span>
                    </div>
                    <div className="h-1.5 bg-surface-subtle rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-500 rounded-full transition-all duration-500"
                        style={{
                          width: `${metrics.total > 0 ? (metrics.genCount / metrics.total) * 100 : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </BentoCard>

              <BentoCard variant="white" className="p-5">
                <h4 className="text-xs font-semibold text-ink-muted uppercase tracking-wider mb-3">
                  Technician Performance
                </h4>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {technicianPerformance.length === 0 ? (
                    <p className="text-xs text-ink-secondary">No technicians available.</p>
                  ) : (
                    technicianPerformance.map((technician) => (
                      <div key={technician._id} className="flex items-center justify-between gap-3 rounded-xl border border-surface-border p-2.5">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-ink-primary truncate">{technician.name}</p>
                          <p className="text-xs text-ink-muted">{technician.techAvailability}</p>
                        </div>
                        <div className="text-right text-xs text-ink-secondary whitespace-nowrap">
                          <span className="font-semibold text-ink-primary">{technician.counts.active}</span> active ·{" "}
                          <span className="font-semibold text-ink-primary">{technician.counts.completed}</span> done
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </BentoCard>
            </div>

            {/* Column 2: Service Jobs List + Sub-tabs (lg:col-span-5) */}
            <div className="lg:col-span-5 space-y-4">
              <BentoCard variant="lavender" className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-display font-bold text-ink-primary">
                      Service Requests
                    </h3>
                    <p className="text-xs text-ink-secondary mt-0.5">
                      Filter and manage customer maintenance workflows
                    </p>
                  </div>
                  <button
                    onClick={loadList}
                    disabled={loading}
                    className="p-1.5 rounded-xl border border-surface-border text-ink-muted hover:text-ink-primary hover:bg-surface-subtle transition-colors self-start sm:self-auto"
                    title="Refresh list"
                  >
                    <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                  </button>
                </div>

                {/* Status Sub-tabs */}
                {jobTabs.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 p-1 bg-surface-subtle rounded-2xl border border-surface-border/50">
                    {jobTabs.map((t) => {
                      const tabKey = t.key ?? t.id;
                      const isActive = tab === tabKey || (tabKey === "all" && !tab) || (tabKey === "" && !tab);
                      return (
                        <button
                          key={tabKey}
                          onClick={() => setTab(tabKey === "all" ? "" : tabKey)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                            isActive
                              ? "bg-surface-card text-ink-primary border border-surface-border"
                              : "text-ink-secondary hover:text-ink-primary"
                          }`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Search input */}
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by ID, type, or customer..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface-subtle border border-surface-border text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/20"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Job List */}
                <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                  {loading ? (
                    <div className="py-12 text-center text-xs text-ink-secondary">
                      Loading service requests...
                    </div>
                  ) : filteredRequests.length === 0 ? (
                    <div className="py-12 text-center text-xs text-ink-secondary">
                      No service requests match the filter.
                    </div>
                  ) : (
                    filteredRequests.map((r) => {
                      const isSelected = selected?._id === r._id;
                      return (
                        <div
                          key={r._id}
                          onClick={() => open(r._id)}
                          className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                            isSelected
                              ? "bg-brand-soft/70 border-brand dark:bg-brand-soft/30"
                              : "bg-surface-card border-surface-border hover:bg-surface-subtle/70"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="font-mono text-xs font-bold text-ink-primary">
                              {r.requestId}
                            </span>
                            <StatusBadge status={r.status} />
                          </div>
                          <div className="flex items-center justify-between text-xs text-ink-secondary">
                            <span className="font-medium text-ink-primary">
                              {r.category} · {r.serviceType?.replace("_", " ")}
                            </span>
                            {r.bookingType === "emergency" && (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-2 py-0.5 rounded-md border border-red-200 dark:border-red-900/60">
                                <ShieldAlert className="w-3 h-3" />
                                EMERGENCY
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between text-xs text-ink-muted mt-2 pt-2 border-t border-surface-border/50">
                            <span>
                              {r.customerId?.name || "Customer"}
                            </span>
                            <span>
                              {new Date(r.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </BentoCard>
            </div>

            {/* Column 3: Selected Job Detail & Action Workspace (lg:col-span-4) */}
            <div className="lg:col-span-4 space-y-4">
              <BentoCard variant="white" className="p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-surface-border pb-4">
                  <div>
                    <h3 className="text-base font-display font-bold text-ink-primary">
                      Job Workspace
                    </h3>
                    <p className="text-xs text-ink-secondary mt-0.5">
                      Review, dispatch & complete
                    </p>
                  </div>
                  {selected && <StatusBadge status={s} />}
                </div>

                {error && <Notice tone="error">{error}</Notice>}
                {message && <Notice>{message}</Notice>}

                {!selected ? (
                  <div className="py-16 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-surface-subtle flex items-center justify-center mx-auto text-ink-muted">
                      <FileText className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-medium text-ink-secondary">
                      No request selected
                    </p>
                    <p className="text-xs text-ink-muted max-w-[200px] mx-auto">
                      Select a service job from the middle list to view details and take actions.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {/* Job Details Card */}
                    <div className="p-3.5 rounded-2xl bg-surface-subtle/60 border border-surface-border space-y-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-ink-secondary">Request ID</span>
                        <span className="font-mono font-bold text-ink-primary">
                          {selected.requestId}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-ink-secondary">Category / Type</span>
                        <span className="font-semibold text-ink-primary">
                          {selected.category} · {selected.serviceType}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-ink-secondary">Customer</span>
                        <span className="font-semibold text-ink-primary">
                          {selected.customerId?.name || "Customer"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-ink-secondary">Equipment</span>
                        <span className="font-semibold text-ink-primary">
                          {selected.equipmentId?.brand} {selected.equipmentId?.model}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-ink-secondary">Visit Fee</span>
                        <span className="font-semibold text-ink-primary">
                          {selected.visitFeePayment?.trxId
                            ? `TrxID ${selected.visitFeePayment.trxId}`
                            : "Not submitted"}
                          {payStatus ? ` (${paymentStatusLabel(payStatus)})` : ""}
                        </span>
                      </div>
                      {selected.technician && (
                        <div className="flex items-center justify-between pt-2 border-t border-surface-border">
                          <span className="text-ink-secondary">Technician</span>
                          <span className="font-semibold text-ink-primary">
                            {selected.technician?.name || "Assigned"}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* STATUS ACTION 1: Confirm Payment */}
                    {s === "Submitted" && payStatus === "pending_verification" && (
                      <div className="space-y-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60">
                        <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                          <AlertCircle className="w-4 h-4" />
                          Confirm Visit Fee Payment
                        </div>
                        <button
                          disabled={busy}
                          onClick={() =>
                            act("/verify-payment", { status: "verified" }, "Visit fee confirmed.")
                          }
                          className="w-full py-2 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover disabled:opacity-50 transition-colors"
                        >
                          Confirm Payment
                        </button>
                        <div className="flex gap-2">
                          <input
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Rejection reason"
                            className="flex-1 px-3 py-1.5 rounded-xl border border-surface-border text-xs bg-surface-card"
                          />
                          <button
                            disabled={busy || !rejectReason}
                            onClick={() =>
                              act(
                                "/verify-payment",
                                { status: "rejected", rejectionReason: rejectReason },
                                "Payment rejected."
                              )
                            }
                            className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-semibold disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    )}

                    {/* STATUS ACTION 2: Mark Under Review */}
                    {s === "Submitted" && (
                      <div className="pt-2">
                        <button
                          disabled={busy}
                          onClick={() =>
                            act("/review", { action: "under_review" }, "Marked under review.")
                          }
                          className="w-full py-2.5 rounded-xl border border-surface-border text-xs font-semibold text-ink-primary hover:bg-surface-subtle transition-colors"
                        >
                          Mark Under Review
                        </button>
                      </div>
                    )}

                    {/* STATUS ACTION 3: Review & Schedule / Approve / Reject */}
                    {(s === "Under Review" || s === "Submitted") && (
                      <div className="space-y-3 pt-2">
                        <h4 className="text-xs font-bold text-ink-primary">
                          Review & Schedule
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="block text-xs font-medium text-ink-secondary mb-1">
                              Scheduled time
                            </label>
                            <input
                              type="datetime-local"
                              value={scheduledAtInput}
                              onChange={(e) => setScheduledAtInput(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-xl border border-surface-border text-xs bg-surface-card text-ink-primary"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-ink-secondary mb-1">
                              Est. duration (mins)
                            </label>
                            <input
                              type="number"
                              min={15}
                              max={480}
                              value={durationMinutes}
                              onChange={(e) => setDurationMinutes(Number(e.target.value))}
                              className="w-full px-2.5 py-1.5 rounded-xl border border-surface-border text-xs bg-surface-card text-ink-primary"
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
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
                                "Request accepted."
                              )
                            }
                            className="w-full py-2.5 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover disabled:opacity-50 transition-colors"
                          >
                            Approve Request
                          </button>
                          {payStatus !== "verified" && (
                            <p className="text-xs text-amber-600 dark:text-amber-400">
                              * Confirm the visit fee before accepting this request.
                            </p>
                          )}
                        </div>

                        <div className="flex gap-2 pt-1">
                          <input
                            value={reviewRejectReason}
                            onChange={(e) => setReviewRejectReason(e.target.value)}
                            placeholder="Rejection reason..."
                            className="flex-1 px-3 py-1.5 rounded-xl border border-surface-border text-xs bg-surface-card text-ink-primary"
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
                            className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-semibold disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    )}

                    {/* STATUS ACTION 4: Assign Technician */}
                    {(s === "Approved" || s === "Assigned") && (
                      <div className="space-y-3 pt-2">
                        <h4 className="text-xs font-bold text-ink-primary">
                          {s === "Assigned" ? "Reassign Technician" : "Assign Technician"}
                        </h4>
                        <div>
                          <select
                            value={assignTech}
                            onChange={(e) => setAssignTech(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-surface-border text-xs bg-surface-card text-ink-primary"
                          >
                            <option value="">Select a technician</option>
                            {technicians.map((t) => (
                              <option key={t._id} value={t._id}>
                                {t.name} ({t.techAvailability})
                              </option>
                            ))}
                          </select>
                        </div>

                        {assignTech && (() => {
                          const chosen = technicians.find((t) => t._id === assignTech);
                          return chosen ? (
                            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-surface-subtle border border-surface-border text-xs">
                              <TechnicianAvatar technician={chosen} size="sm" />
                              <div className="min-w-0">
                                <div className="font-semibold text-ink-primary truncate">
                                  {chosen.name}
                                </div>
                                <div className="text-xs text-ink-secondary truncate">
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
                            className="w-full px-3 py-1.5 rounded-xl border border-surface-border text-xs bg-surface-card text-ink-primary"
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
                          className="w-full py-2.5 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover disabled:opacity-50 transition-colors"
                        >
                          {s === "Assigned" ? "Confirm Reassignment" : "Dispatch Technician"}
                        </button>
                      </div>
                    )}

                    {/* STATUS ACTION 5: Inspecting Status */}
                    {s === "Inspecting" && (
                      <div className="p-4 rounded-2xl bg-surface-subtle border border-surface-border text-xs space-y-2">
                        <div className="flex items-center gap-2 font-semibold text-ink-primary">
                          <Activity className="w-4 h-4 text-brand" />
                          Inspection In Progress
                        </div>
                        <p className="text-ink-secondary">
                          The assigned technician is currently inspecting the equipment. Waiting for diagnosis report.
                        </p>
                      </div>
                    )}

                    {/* STATUS ACTION 6: Quotation Creation */}
                    {["Inspecting", "Inspection Report Submitted", "Quote Sent"].includes(s) && (
                      <div className="space-y-3 pt-2">
                        <h4 className="text-xs font-bold text-ink-primary">
                          Cost Quotation
                        </h4>

                        <div className="space-y-2">
                          {quoteItems.map((line, i) => (
                            <div key={i} className="flex gap-2">
                              <select
                                value={line.partId}
                                onChange={(e) =>
                                  updateQuoteLine(i, { partId: e.target.value })
                                }
                                className="flex-1 px-2.5 py-1.5 rounded-xl border border-surface-border text-xs bg-surface-card text-ink-primary truncate"
                              >
                                <option value="">Select part</option>
                                {catalog.map((p) => (
                                  <option key={p._id} value={p._id}>
                                    {p.name} ({p.unitPrice} BDT)
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                min={1}
                                value={line.quantity}
                                onChange={(e) =>
                                  updateQuoteLine(i, { quantity: Number(e.target.value) })
                                }
                                className="w-16 px-2 py-1.5 rounded-xl border border-surface-border text-xs bg-surface-card text-ink-primary text-center"
                              />
                            </div>
                          ))}
                        </div>

                        <button
                          onClick={addQuoteLine}
                          className="text-xs font-semibold text-brand hover:underline flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Part Line
                        </button>

                        <div>
                          <label className="block text-xs font-medium text-ink-secondary mb-1">
                            Labour Charge (BDT)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={labour}
                            onChange={(e) => setLabour(e.target.value)}
                            placeholder="0"
                            className="w-full px-3 py-1.5 rounded-xl border border-surface-border text-xs bg-surface-card text-ink-primary"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="number"
                            min={0}
                            value={headTechnicianCharge}
                            onChange={(e) => setHeadTechnicianCharge(e.target.value)}
                            placeholder="Head technician"
                            className="w-full px-3 py-1.5 rounded-xl border border-surface-border text-xs bg-surface-card text-ink-primary"
                          />
                          <input
                            type="number"
                            min={0}
                            value={transportationCost}
                            onChange={(e) => setTransportationCost(e.target.value)}
                            placeholder="Transport"
                            className="w-full px-3 py-1.5 rounded-xl border border-surface-border text-xs bg-surface-card text-ink-primary"
                          />
                          <input
                            type="number"
                            min={0}
                            value={otherCharges}
                            onChange={(e) => setOtherCharges(e.target.value)}
                            placeholder="Additional"
                            className="w-full px-3 py-1.5 rounded-xl border border-surface-border text-xs bg-surface-card text-ink-primary"
                          />
                        </div>

                        <textarea
                          value={quotationNotes}
                          onChange={(e) => setQuotationNotes(e.target.value)}
                          placeholder="Quotation notes..."
                          rows={2}
                          className="w-full px-3 py-1.5 rounded-xl border border-surface-border text-xs bg-surface-card text-ink-primary"
                        />

                        <button
                          disabled={busy || labour === "" || quoteItems.some((l) => !l.partId)}
                          onClick={() =>
                            act(
                              "/quotation",
                              {
                                items: quoteItems,
                                labourCharge: Number(labour),
                                headTechnicianCharge: Number(headTechnicianCharge || 0),
                                transportationCost: Number(transportationCost || 0),
                                otherCharges: Number(otherCharges || 0),
                                notes: quotationNotes.trim(),
                              },
                              "Quotation sent to customer."
                            )
                          }
                          className="w-full py-2.5 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover disabled:opacity-50 transition-colors"
                        >
                          Send Quotation
                        </button>
                      </div>
                    )}

                    {selected.diagnosis && (
                      <div className="p-3.5 rounded-2xl border border-surface-border bg-surface-subtle/60 space-y-2 text-xs">
                        <p className="font-semibold text-ink-primary">Before-inspection report</p>
                        <p className="text-ink-secondary">{selected.diagnosis.problemFound}</p>
                        <p className="text-ink-secondary">Root cause: {selected.diagnosis.rootCause}</p>
                        <p className="text-ink-secondary">Estimated labour: ৳{selected.diagnosis.estimatedLabour}</p>
                      </div>
                    )}

                    {selected.completionReport && (
                      <div className="p-3.5 rounded-2xl border border-surface-border bg-surface-subtle/60 space-y-2 text-xs">
                        <p className="font-semibold text-ink-primary">After-service report</p>
                        <p className="text-ink-secondary">{selected.completionReport.workPerformed}</p>
                        {selected.completionReport.finalCondition && (
                          <p className="text-ink-secondary">Final condition: {selected.completionReport.finalCondition}</p>
                        )}
                        {selected.completionReport.serviceNotes && (
                          <p className="text-ink-secondary">Notes: {selected.completionReport.serviceNotes}</p>
                        )}
                      </div>
                    )}

                    {selected.attachments?.length > 0 && (
                      <JobAttachmentsPanel
                        bookingId={selected._id}
                        canEdit={false}
                        beforeInspectionNotes={selected.beforeInspectionNotes || ""}
                        finalCondition={selected.finalCondition || ""}
                        attachments={selected.attachments}
                      />
                    )}

                    {/* STATUS ACTION 7: Close / Rework Job */}
                    {s === "Completed" && (
                      <div className="space-y-3 pt-2">
                        <h4 className="text-xs font-bold text-ink-primary">
                          Job Resolution
                        </h4>
                        <select
                          value={closeAction}
                          onChange={(e) => setCloseAction(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-surface-border text-xs bg-surface-card text-ink-primary"
                        >
                          <option value="close">Close & Archive Job</option>
                          <option value="rework">Send Back for Rework</option>
                        </select>

                        {closeAction === "rework" && (
                          <input
                            value={reworkReason}
                            onChange={(e) => setReworkReason(e.target.value)}
                            placeholder="Rework reason (required)"
                            className="w-full px-3 py-1.5 rounded-xl border border-surface-border text-xs bg-surface-card text-ink-primary"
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
                          className="w-full py-2.5 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover disabled:opacity-50 transition-colors"
                        >
                          Confirm Action
                        </button>
                      </div>
                    )}

                    {/* CANCEL REQUEST OPTION */}
                    {["Submitted", "Under Review", "Approved", "Assigned"].includes(s) && (
                      <div className="pt-3 border-t border-surface-border">
                        <div className="flex gap-2">
                          <input
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="Cancellation reason..."
                            className="flex-1 px-3 py-1.5 rounded-xl border border-surface-border text-xs bg-surface-card text-ink-primary"
                          />
                          <button
                            disabled={busy || !cancelReason}
                            onClick={() =>
                              act("/cancel", { reason: cancelReason }, "Request cancelled.")
                            }
                            className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-semibold disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </BentoCard>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
