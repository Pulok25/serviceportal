import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, Clock, RefreshCw, UserCheck, Wrench } from "lucide-react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import StatusBadge from "../../components/StatusBadge";
import TechnicianAvatar from "../../components/portal/TechnicianAvatar";
import JobWorkspace from "../../components/tech/JobWorkspace";
import BentoCard from "../../components/ui/BentoCard";
import StatCard from "../../components/ui/StatCard";

const AVAILABILITY = ["Available", "Busy", "Off"];
const GROUPS = {
  pending: ["Assigned", "Inspecting", "Inspection Report Submitted"],
  active: ["Quote Sent", "In Progress", "Waiting for Parts", "Pending"],
  completed: ["Completed", "Reviewed", "Closed"],
};

export default function TechConsole() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [selected, setSelected] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [availability, setAvailability] = useState(user?.techAvailability || "Available");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const workspaceRef = useRef(null);
  const openRequest = useRef(null);

  async function loadJobs() {
    setLoading(true);
    try {
      const res = await api("/api/bookings");
      setJobs(res.requests || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadJob(id) {
    openRequest.current = id;
    const res = await api(`/api/bookings/${id}`);
    // Ignore a slow response for a job the technician has already moved away from
    if (openRequest.current === id) setSelected(res.booking);
  }

  useEffect(() => {
    if (user?.techAvailability) setAvailability(user.techAvailability);
  }, [user?.techAvailability]);

  useEffect(() => {
    loadJobs();
    api("/api/catalog/parts").then((r) => setCatalog(r.parts || [])).catch(() => {});
  }, []);

  async function openJob(id) {
    setError("");
    setMessage("");
    try {
      await loadJob(id);
      // On narrow screens the workspace sits below the list
      if (window.innerWidth < 1024) {
        requestAnimationFrame(() => workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function refreshAll() {
    setError("");
    try {
      await Promise.all([loadJobs(), selected ? loadJob(selected._id) : null]);
    } catch (err) {
      setError(err.message);
    }
  }

  async function changeAvailability(value) {
    setError("");
    setMessage("");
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

  const metrics = useMemo(() => {
    const count = (list) => jobs.filter((j) => list.includes(j.status)).length;
    return {
      all: jobs.length,
      pending: count(GROUPS.pending),
      active: count(GROUPS.active),
      completed: count(GROUPS.completed),
    };
  }, [jobs]);

  const visibleJobs = filter === "all" ? jobs : jobs.filter((j) => GROUPS[filter].includes(j.status));

  const stats = [
    { key: "all", label: "Total assigned", icon: UserCheck, tone: "brand" },
    { key: "pending", label: "Pending", icon: Clock, tone: "warning" },
    { key: "active", label: "In progress", icon: Wrench, tone: "default" },
    { key: "completed", label: "Completed", icon: CheckCircle2, tone: "success" },
  ];

  return (
    <div className="space-y-6">
      <BentoCard className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <TechnicianAvatar technician={user} size="lg" />
          <div>
            <h2 className="text-xl sm:text-2xl font-display font-semibold text-ink-primary">My Workday</h2>
            <p className="text-sm text-ink-secondary">Your assigned service jobs.</p>
          </div>
        </div>
        <label className="text-sm font-medium text-ink-secondary">
          Availability
          <select value={availability} onChange={(e) => changeAvailability(e.target.value)} className="input-field block mt-1 !w-44">
            {AVAILABILITY.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
      </BentoCard>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3.5 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {message && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{message}</p>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setFilter(s.key)}
            aria-pressed={filter === s.key}
            className={`text-left rounded-lg card-lift ${filter === s.key ? "ring-2 ring-brand" : ""}`}
          >
            <StatCard label={s.label} value={metrics[s.key]} icon={s.icon} tone={s.tone} className="h-full" />
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <BentoCard className="lg:col-span-4 !p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-display font-semibold text-ink-primary">
              {filter === "all" ? "Assigned jobs" : `${stats.find((s) => s.key === filter).label} jobs`}
            </h3>
            <button type="button" onClick={refreshAll} disabled={loading} aria-label="Refresh jobs" title="Refresh jobs" className="btn-secondary !p-2">
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
          {loading && jobs.length === 0 ? (
            <p className="text-sm text-ink-secondary text-center py-10">Loading...</p>
          ) : visibleJobs.length === 0 ? (
            <p className="text-sm text-ink-secondary text-center py-10">No jobs to show.</p>
          ) : (
            <div className="space-y-2 overflow-y-auto max-h-[60vh] lg:max-h-[75vh] pr-1">
              {visibleJobs.map((j) => (
                <button
                  key={j._id}
                  type="button"
                  onClick={() => openJob(j._id)}
                  aria-current={selected?._id === j._id}
                  className={`w-full text-left p-3.5 rounded-lg border transition-colors ${selected?._id === j._id ? "bg-brand-soft border-brand" : "bg-surface-card border-surface-border hover:border-ink-primary/40"}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-sm font-bold text-ink-primary">{j.requestId}</span>
                    <StatusBadge status={j.status} />
                  </div>
                  <p className="text-sm text-ink-secondary capitalize">
                    {j.serviceType?.replaceAll("_", " ")} · {j.bookingType}
                  </p>
                  <p className="text-xs text-ink-muted mt-1 truncate">
                    {j.customerId?.name || "Customer"} · {j.equipmentId?.brand} {j.equipmentId?.model}
                  </p>
                </button>
              ))}
            </div>
          )}
        </BentoCard>

        <div ref={workspaceRef} className="lg:col-span-8 scroll-mt-20">
          <BentoCard>
            {!selected ? (
              <p className="text-center py-16 text-sm text-ink-secondary">Select a job to work on it.</p>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                  className="lg:hidden link-arrow mb-4"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to jobs
                </button>
                <JobWorkspace
                  key={selected._id}
                  job={selected}
                  catalog={catalog}
                  onChanged={async () => {
                    await loadJob(selected._id);
                    loadJobs();
                  }}
                />
              </>
            )}
          </BentoCard>
        </div>
      </div>
    </div>
  );
}
