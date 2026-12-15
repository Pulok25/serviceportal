import { useEffect, useState, useMemo } from "react";
import {
  Wrench,
  Clock,
  CheckCircle2,
  AlertCircle,
  Activity,
  RefreshCw,
  FileText,
  UserCheck,
} from "lucide-react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import StatusBadge from "../../components/StatusBadge";
import JobAttachmentsPanel from "../../components/portal/JobAttachmentsPanel";
import TechnicianAvatar from "../../components/portal/TechnicianAvatar";
import BentoCard from "../../components/ui/BentoCard";
import StatCard from "../../components/ui/StatCard";

const AVAILABILITY = ["Available", "Busy", "Off"];

export default function TechConsole() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [selected, setSelected] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [availability, setAvailability] = useState(user?.techAvailability || "Available");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [diag, setDiag] = useState({ problemFound: "", rootCause: "", estimatedLabour: "" });
  const [part, setPart] = useState({ partId: "", serialOrBatchNumber: "", oldPartReturnedToCustomer: false });
  const [labourUnits, setLabourUnits] = useState("");
  const [servicingCharge, setServicingCharge] = useState("");
  const [workPerformed, setWorkPerformed] = useState("");
  const [finalCondition, setFinalCondition] = useState("");
  const [serviceNotes, setServiceNotes] = useState("");
  const [hourMeterReading, setHourMeterReading] = useState("");

  async function loadJobs() {
    setLoading(true);
    setError("");
    try {
      const res = await api("/api/bookings");
      setJobs(res.requests || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user?.techAvailability) {
      setAvailability(user.techAvailability);
    }
  }, [user?.techAvailability]);

  useEffect(() => {
    loadJobs();
    api("/api/catalog/parts").then((r) => setCatalog(r.parts || [])).catch(() => {});
  }, []);

  async function openJob(id) {
    setError("");
    setMessage("");
    try {
      const res = await api(`/api/bookings/${id}`);
      setSelected(res.booking);
    } catch (err) {
      setError(err.message);
    }
  }

  async function changeAvailability(value) {
    setError("");
    try {
      const res = await api("/api/technician/availability", {
        method: "PATCH",
        body: { availability: value },
      });
      setAvailability(res.techAvailability);
      setMessage("Availability updated.");
    } catch (err) {
      setError(err.message);
    }
  }

  async function act(path, body, successText) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(`/api/bookings/${selected._id}${path}`, { method: "POST", body });
      const detail = await api(`/api/bookings/${selected._id}`);
      setSelected(detail.booking);
      setMessage(successText);
      loadJobs();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const s = selected?.status;

  const metrics = useMemo(() => {
    const total = jobs.length;
    const pending = jobs.filter((j) => ["Assigned", "Inspecting", "Inspection Report Submitted"].includes(j.status)).length;
    const active = jobs.filter((j) => ["Quote Sent", "In Progress", "Waiting for Parts", "Pending"].includes(j.status)).length;
    const completed = jobs.filter((j) => ["Completed", "Reviewed", "Closed"].includes(j.status)).length;
    return { total, pending, active, completed };
  }, [jobs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-ink-primary">
            My Workday
          </h2>
          <p className="text-sm text-ink-secondary mt-1">
            Review assigned service jobs and keep your availability up to date.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 self-start sm:self-auto px-3 py-1.5 rounded-xl bg-pastel-mint text-emerald-800 dark:text-emerald-200 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4" />
          {metrics.pending} pending
        </span>
      </div>

      {/* Top Bar - Availability */}
      <BentoCard variant="lavender" className="p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <TechnicianAvatar technician={user} size="lg" />
          <div>
            <h3 className="font-display font-bold text-ink-primary">Technician Console</h3>
            <p className="text-xs text-ink-secondary">Manage your assigned service jobs.</p>
          </div>
        </div>
        <label className="text-xs font-semibold text-ink-secondary">
          Availability
          <select
            value={availability}
            onChange={(e) => changeAvailability(e.target.value)}
            className="mt-1 block px-3 py-2 rounded-xl border border-surface-border text-sm bg-surface-card text-ink-primary"
          >
            {AVAILABILITY.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
      </BentoCard>

      {/* Main 3-column bento grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* Column 1: Stats (lg:col-span-3) */}
        <div className="lg:col-span-3 space-y-3">
          <StatCard label="Total Assigned" value={metrics.total} icon={UserCheck} tone="brand" />
          <StatCard label="Pending" value={metrics.pending} icon={Clock} tone="warning" />
          <StatCard label="In Progress" value={metrics.active} icon={Wrench} tone="default" />
          <StatCard label="Completed" value={metrics.completed} icon={CheckCircle2} tone="success" />
        </div>

        {/* Column 2: Job List (lg:col-span-5) */}
        <div className="lg:col-span-5">
            <BentoCard variant="mint" className="p-5 h-full">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="font-display font-bold text-ink-primary">Assigned Jobs</h3>
                    <button onClick={loadJobs} className="p-1.5 rounded-xl border border-surface-border text-ink-muted hover:text-ink-primary hover:bg-surface-subtle transition-colors">
                        <RefreshCw className="w-4 h-4" />
                    </button>
                </div>
                {loading ? (
                    <p className="text-sm text-ink-secondary text-center py-10">Loading...</p>
                ) : jobs.length === 0 ? (
                    <p className="text-sm text-ink-secondary text-center py-10">No assigned jobs.</p>
                ) : (
                    <div className="space-y-2 overflow-y-auto max-h-[500px] pr-1">
                        {jobs.map((j) => (
                            <button
                                key={j._id}
                                onClick={() => openJob(j._id)}
                                className={`w-full text-left p-3.5 rounded-2xl border transition-all ${selected?._id === j._id ? "bg-brand-soft border-brand shadow-sm" : "bg-surface-card border-surface-border hover:bg-surface-subtle/70"}`}
                            >
                                <div className="flex items-center justify-between gap-2 mb-1">
                                    <span className="font-mono text-xs font-bold text-ink-primary">{j.requestId}</span>
                                    <StatusBadge status={j.status} />
                                </div>
                                <p className="text-xs text-ink-secondary">
                                    {j.serviceType} · {j.bookingType}
                                </p>
                                <p className="text-[11px] text-ink-muted mt-1 truncate">
                                    {j.customerId?.name || "Customer"} · {j.equipmentId?.brand} {j.equipmentId?.model}
                                </p>
                            </button>
                        ))}
                    </div>
                )}
            </BentoCard>
        </div>

        {/* Column 3: Workspace (lg:col-span-4) */}
        <div className="lg:col-span-4">
            <BentoCard variant="white" className="p-5 h-full space-y-4">
                <h3 className="font-display font-bold text-ink-primary border-b border-surface-border pb-4">Job Workspace</h3>

                {error && <div role="alert" className="p-3.5 rounded-2xl border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40">{error}</div>}
                {message && <div className="p-3.5 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40">{message}</div>}

                {!selected ? (
                    <div className="text-center py-16 text-ink-secondary text-xs">Select a job to work on it.</div>
                ) : (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-ink-primary">{selected.requestId}</span>
                            <StatusBadge status={s} />
                        </div>

                        <div className="p-3 rounded-xl bg-surface-subtle border border-surface-border text-xs space-y-1.5">
                            <p><span className="text-ink-muted">Customer:</span> <span className="font-semibold text-ink-primary">{selected.customerId?.name || "Customer"}</span></p>
                            <p><span className="text-ink-muted">Phone:</span> <span className="font-semibold text-ink-primary">{selected.customerId?.phone || "—"}</span></p>
                            <p><span className="text-ink-muted">Equipment:</span> <span className="font-semibold text-ink-primary">{selected.equipmentId?.brand} {selected.equipmentId?.model} {selected.equipmentId?.capacity || ""}</span></p>
                            <p><span className="text-ink-muted">Location:</span> <span className="text-ink-secondary">{selected.address}</span></p>
                        </div>

                        {s === "Assigned" && (
                            <button disabled={busy} onClick={() => act("/inspect", {}, "Inspection started.")} className="w-full py-2 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover transition-colors">
                                Start inspection
                            </button>
                        )}

                        {s === "Inspecting" && (
                            <div className="space-y-3 pt-2">
                                <h4 className="text-xs font-bold text-ink-primary">Before-inspection report</h4>
                                <textarea placeholder="Problem found..." value={diag.problemFound} onChange={(e) => setDiag({ ...diag, problemFound: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-surface-border bg-surface-card text-ink-primary placeholder:text-ink-muted text-xs" rows={2} />
                                <textarea placeholder="Root cause..." value={diag.rootCause} onChange={(e) => setDiag({ ...diag, rootCause: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-surface-border bg-surface-card text-ink-primary placeholder:text-ink-muted text-xs" rows={2} />
                                <input type="number" placeholder="Estimated labour (BDT)" value={diag.estimatedLabour} onChange={(e) => setDiag({ ...diag, estimatedLabour: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-surface-border bg-surface-card text-ink-primary placeholder:text-ink-muted text-xs" />
                                <button disabled={busy || diag.problemFound.length < 5 || diag.rootCause.length < 5 || diag.estimatedLabour === ""} onClick={() => act("/diagnosis", { problemFound: diag.problemFound, rootCause: diag.rootCause, estimatedLabour: Number(diag.estimatedLabour), recommendedParts: [] }, "Diagnosis submitted.")} className="w-full py-2 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover">
                                    Submit report to Manager
                                </button>
                            </div>
                        )}

                        {s === "Inspection Report Submitted" && (
                            <div className="p-3.5 rounded-xl border border-violet-200 dark:border-violet-900/60 bg-violet-50 dark:bg-violet-950/40 text-xs text-violet-800 dark:text-violet-200">
                                Report submitted. Wait for the Manager to review it and send the quotation.
                            </div>
                        )}

                        {s === "In Progress" && (
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <h4 className="text-xs font-bold text-ink-primary">Record used parts</h4>
                                    <select
                                        value={part.partId}
                                        onChange={(e) => setPart({ ...part, partId: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-surface-border bg-surface-card text-ink-primary text-xs"
                                    >
                                        <option value="">Select part</option>
                                        {catalog.map((item) => (
                                            <option key={item._id} value={item._id}>{item.name} · {item.sku || item.oemPartNumber || "No code"}</option>
                                        ))}
                                    </select>
                                    <input
                                        value={part.serialOrBatchNumber}
                                        onChange={(e) => setPart({ ...part, serialOrBatchNumber: e.target.value })}
                                        placeholder="Serial / batch number"
                                        className="w-full px-3 py-2 rounded-xl border border-surface-border bg-surface-card text-ink-primary text-xs"
                                    />
                                    <label className="flex items-center gap-2 text-xs text-ink-secondary">
                                        <input
                                            type="checkbox"
                                            checked={part.oldPartReturnedToCustomer}
                                            onChange={(e) => setPart({ ...part, oldPartReturnedToCustomer: e.target.checked })}
                                        />
                                        Old part returned to customer
                                    </label>
                                    <button
                                        disabled={busy || !part.partId || !part.serialOrBatchNumber.trim()}
                                        onClick={() => act("/parts", part, "Used part recorded.")}
                                        className="w-full py-2 rounded-xl border border-surface-border text-xs font-semibold text-ink-primary hover:bg-surface-subtle disabled:opacity-50"
                                    >
                                        Record used part
                                    </button>
                                </div>

                                <div className="space-y-2 border-t border-surface-border pt-4">
                                    <h4 className="text-xs font-bold text-ink-primary">After-service report</h4>
                                    <textarea
                                        rows={3}
                                        value={workPerformed}
                                        onChange={(e) => setWorkPerformed(e.target.value)}
                                        placeholder="Work performed..."
                                        className="w-full px-3 py-2 rounded-xl border border-surface-border bg-surface-card text-ink-primary text-xs"
                                    />
                                    <textarea
                                        rows={2}
                                        value={finalCondition}
                                        onChange={(e) => setFinalCondition(e.target.value)}
                                        placeholder="Final equipment condition..."
                                        className="w-full px-3 py-2 rounded-xl border border-surface-border bg-surface-card text-ink-primary text-xs"
                                    />
                                    <textarea
                                        rows={2}
                                        value={serviceNotes}
                                        onChange={(e) => setServiceNotes(e.target.value)}
                                        placeholder="Service notes..."
                                        className="w-full px-3 py-2 rounded-xl border border-surface-border bg-surface-card text-ink-primary text-xs"
                                    />
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                        <input type="number" min={0} value={hourMeterReading} onChange={(e) => setHourMeterReading(e.target.value)} placeholder="Hour meter" className="w-full px-3 py-2 rounded-xl border border-surface-border bg-surface-card text-ink-primary text-xs" />
                                        <input type="number" min={0} value={labourUnits} onChange={(e) => setLabourUnits(e.target.value)} placeholder="Labour units" className="w-full px-3 py-2 rounded-xl border border-surface-border bg-surface-card text-ink-primary text-xs" />
                                        <input type="number" min={0} value={servicingCharge} onChange={(e) => setServicingCharge(e.target.value)} placeholder="Service charge" className="w-full px-3 py-2 rounded-xl border border-surface-border bg-surface-card text-ink-primary text-xs" />
                                    </div>
                                    <button
                                        disabled={busy || workPerformed.trim().length < 10 || servicingCharge === ""}
                                        onClick={() =>
                                            act(
                                                "/complete",
                                                {
                                                    workPerformed: workPerformed.trim(),
                                                    finalCondition: finalCondition.trim(),
                                                    serviceNotes: serviceNotes.trim(),
                                                    hourMeterReading: hourMeterReading === "" ? undefined : Number(hourMeterReading),
                                                    labourUnits: labourUnits === "" ? undefined : Number(labourUnits),
                                                    servicingCharge: Number(servicingCharge),
                                                },
                                                "After-service report submitted to Manager."
                                            )
                                        }
                                        className="w-full py-2 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover disabled:opacity-50"
                                    >
                                        Submit after-service report
                                    </button>
                                </div>
                            </div>
                        )}

                        {["Completed", "Reviewed", "Closed"].includes(s) && (
                            <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-800 dark:text-emerald-200">
                                Work submitted. Final confirmation is handled by the Manager.
                            </div>
                        )}

                        <JobAttachmentsPanel
                            bookingId={selected._id}
                            canEdit={["Assigned", "Inspecting", "Inspection Report Submitted", "In Progress"].includes(s)}
                            beforeInspectionNotes={selected.beforeInspectionNotes || ""}
                            finalCondition={selected.finalCondition || ""}
                            attachments={selected.attachments || []}
                            onRefresh={() => openJob(selected._id)}
                        />
                    </div>
                )}
            </BentoCard>
        </div>
      </div>
    </div>
  );
}
