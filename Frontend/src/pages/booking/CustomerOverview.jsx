import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Wrench,
  PlusCircle,
  ClipboardList,
  Home,
  Cpu,
  FileText,
  TrendingUp,
  Activity,
  AlertCircle,
  CheckCircle,
  Clock,
  XCircle,
} from "lucide-react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import StatusBadge from "../../components/StatusBadge";
import BentoCard from "../../components/ui/BentoCard";
import StatCard from "../../components/ui/StatCard";

export default function CustomerOverview() {
  const { user } = useAuth();
  const [equipment, setEquipment] = useState([]);
  const [requests, setRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      api("/api/equipment"),
      api("/api/bookings"),
      api("/api/notifications?limit=10"),
    ])
      .then(([eqRes, reqRes, notifRes]) => {
        setEquipment(eqRes.equipment || []);
        setRequests(reqRes.requests || []);
        setNotifications(notifRes.notifications || []);
      })
      .catch((err) => {
        setError(err.message || "Failed to load dashboard data");
      })
      .finally(() => setLoading(false));
  }, []);

  const activeCount = useMemo(
    () =>
      requests.filter(
        (r) => !["Closed", "Cancelled", "Rejected", "Quote Declined"].includes(r.status)
      ).length,
    [requests]
  );

  const completedCount = useMemo(
    () => requests.filter((r) => r.status === "Closed").length,
    [requests]
  );

  const totalSpent = useMemo(
    () =>
      requests
        .filter((r) => r.status === "Closed" && r.finalAmount)
        .reduce((sum, r) => sum + Number(r.finalAmount || 0), 0),
    [requests]
  );

  const acEquipment = useMemo(
    () => equipment.filter((e) => e.category === "AC").length,
    [equipment]
  );
  const genEquipment = useMemo(
    () => equipment.filter((e) => e.category === "Generator").length,
    [equipment]
  );
  const totalEquipment = equipment.length || 1;

  const statusCounts = useMemo(() => {
    const counts = { pending: 0, inProgress: 0, completed: 0, cancelled: 0 };
    requests.forEach((r) => {
      const s = r.status?.toLowerCase();
      if (s?.includes("pend") || s?.includes("quot") || s?.includes("new")) counts.pending++;
      else if (s?.includes("progress") || s?.includes("inspect")) counts.inProgress++;
      else if (s === "closed") counts.completed++;
      else if (s === "cancelled" || s === "rejected") counts.cancelled++;
    });
    return counts;
  }, [requests]);

  const unreadNotifs = notifications.filter((n) => !n.isRead).length;

  const formatBdt = (value) => {
    const num = Number(value || 0);
    return `৳ ${num.toLocaleString("en-US")}`;
  };

  const stats = [
    {
      label: "Registered Equipment",
      value: equipment.length,
      sub: `${acEquipment} AC · ${genEquipment} Generator`,
      icon: Cpu,
      tone: "brand",
    },
    {
      label: "Active Service Requests",
      value: activeCount,
      sub: `${statusCounts.pending} pending · ${statusCounts.inProgress} in progress`,
      icon: ClipboardList,
      tone: "success",
    },
    {
      label: "Completed Jobs",
      value: completedCount,
      sub: "All-time service history",
      icon: CheckCircle,
      tone: "default",
    },
    {
      label: "Total Spent",
      value: formatBdt(totalSpent),
      sub: "On completed services",
      icon: TrendingUp,
      tone: "warning",
    },
  ];

  const recentActivity = useMemo(() => {
    const activities = [
      ...requests.slice(0, 5).map((r) => ({
        id: r._id,
        type: "booking",
        title: `Booking ${r.requestId}`,
        description: `${r.category} • ${r.serviceType.replace("_", " ")}`,
        status: r.status,
        time: r.createdAt,
      })),
      ...notifications.slice(0, 3).map((n) => ({
        id: n._id,
        type: "notification",
        title: n.title,
        description: n.message,
        status: n.isRead ? "read" : "unread",
        time: n.createdAt,
      })),
    ];
    return activities
      .sort((a, b) => new Date(b.time) - new Date(a.time))
      .slice(0, 8);
  }, [requests, notifications]);

  const upcomingBookings = useMemo(() => {
    return requests
      .filter((r) => !["Closed", "Cancelled", "Rejected", "Quote Declined"].includes(r.status))
      .slice(0, 4);
  }, [requests]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-surface-subtle animate-pulse rounded-xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 bg-surface-subtle animate-pulse rounded-2xl" />
          ))}
        </div>
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-64 bg-surface-subtle animate-pulse rounded-2xl" />
          <div className="h-64 bg-surface-subtle animate-pulse rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-900/60 dark:text-rose-400 p-4 rounded-2xl" role="alert">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-ink-primary">
            Welcome back, {user?.name?.split(" ")[0] || "there"}
          </h2>
          <p className="text-sm text-ink-secondary mt-1">
            A clear view of your equipment, service visits, and latest updates.
          </p>
        </div>
        <Link
          to="/dashboard/book"
          className="btn-pill-primary !py-2.5 !px-5 self-start sm:self-auto"
        >
          <PlusCircle className="w-4 h-4" />
          Book Service
        </Link>
      </div>

      <div className="rounded-2xl bg-pastel-lavender/70 border border-surface-border px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-sm text-ink-primary">
          <span className="w-9 h-9 rounded-xl bg-surface-card border border-surface-border flex items-center justify-center shrink-0 text-brand">
            <Home className="w-4 h-4" />
          </span>
          <span>
            {activeCount > 0
              ? `You have ${activeCount} active service request${activeCount === 1 ? "" : "s"} to keep an eye on.`
              : "Your service overview is up to date. Book a visit whenever you need one."}
          </span>
        </div>
        <Link
          to="/dashboard/requests"
          className="px-3.5 py-1.5 rounded-xl bg-surface-card border border-surface-border text-xs font-semibold text-ink-primary hover:bg-surface-subtle"
        >
          View bookings
        </Link>
      </div>

      {/* Top Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, idx) => (
          <StatCard
            key={idx}
            label={stat.label}
            value={stat.value}
            subtext={stat.sub}
            icon={stat.icon}
            tone={stat.tone}
          />
        ))}
      </div>

      {/* Main Dashboard Grid: 3 columns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Stacked Cards */}
        <div className="lg:col-span-3 space-y-5">
          {/* Equipment Distribution */}
          <BentoCard variant="mint" className="h-full">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-base font-display font-bold text-ink-primary">
                  Equipment Breakdown
                </h3>
                <p className="text-xs text-ink-secondary mt-0.5">
                  {equipment.length} registered units
                </p>
              </div>
              <Cpu className="w-5 h-5 text-ink-muted" />
            </div>
            {equipment.length === 0 ? (
              <div className="text-center py-8 text-sm text-ink-secondary">
                No equipment registered yet.
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-ink-secondary">AC Units</span>
                    <span className="font-semibold text-ink-primary">{acEquipment}</span>
                  </div>
                  <div className="h-2 bg-surface-subtle rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand rounded-full transition-all duration-500"
                      style={{ width: `${(acEquipment / totalEquipment) * 100}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-ink-secondary">Generators</span>
                    <span className="font-semibold text-ink-primary">{genEquipment}</span>
                  </div>
                  <div className="h-2 bg-surface-subtle rounded-full overflow-hidden">
                    <div
                      className="h-full bg-pastel-amber rounded-full transition-all duration-500"
                      style={{ width: `${(genEquipment / totalEquipment) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
          </BentoCard>

          {/* Service Status Distribution */}
          <BentoCard variant="amber" className="h-full">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-base font-display font-bold text-ink-primary">
                  Service Status
                </h3>
                <p className="text-xs text-ink-secondary mt-0.5">
                  {requests.length} total bookings
                </p>
              </div>
              <ClipboardList className="w-5 h-5 text-ink-muted" />
            </div>
            {requests.length === 0 ? (
              <div className="text-center py-8 text-sm text-ink-secondary">
                No service bookings yet.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-3 h-3 rounded-full bg-amber-500"
                    title="Pending / Quote Sent"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between text-xs">
                      <span className="text-ink-secondary">Pending / Quote</span>
                      <span className="font-semibold text-ink-primary">{statusCounts.pending}</span>
                    </div>
                    <div className="h-1.5 bg-surface-subtle rounded-full overflow-hidden mt-1">
                      <div
                        className="h-full bg-amber-500 rounded-full"
                        style={{
                          width:
                            requests.length > 0
                              ? `${(statusCounts.pending / requests.length) * 100}%`
                              : 0,
                        }}
                      />
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-blue-500" title="In Progress" />
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between text-xs">
                      <span className="text-ink-secondary">In Progress</span>
                      <span className="font-semibold text-ink-primary">{statusCounts.inProgress}</span>
                    </div>
                    <div className="h-1.5 bg-surface-subtle rounded-full overflow-hidden mt-1">
                      <div
                        className="h-full bg-blue-500 rounded-full"
                        style={{
                          width:
                            requests.length > 0
                              ? `${(statusCounts.inProgress / requests.length) * 100}%`
                              : 0,
                        }}
                      />
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-emerald-500" title="Completed" />
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between text-xs">
                      <span className="text-ink-secondary">Completed</span>
                      <span className="font-semibold text-ink-primary">{statusCounts.completed}</span>
                    </div>
                    <div className="h-1.5 bg-surface-subtle rounded-full overflow-hidden mt-1">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{
                          width:
                            requests.length > 0
                              ? `${(statusCounts.completed / requests.length) * 100}%`
                              : 0,
                        }}
                      />
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-rose-500" title="Cancelled / Rejected" />
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between text-xs">
                      <span className="text-ink-secondary">Cancelled</span>
                      <span className="font-semibold text-ink-primary">{statusCounts.cancelled}</span>
                    </div>
                    <div className="h-1.5 bg-surface-subtle rounded-full overflow-hidden mt-1">
                      <div
                        className="h-full bg-rose-500 rounded-full"
                        style={{
                          width:
                            requests.length > 0
                              ? `${(statusCounts.cancelled / requests.length) * 100}%`
                              : 0,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </BentoCard>
        </div>

        {/* Center Column: Upcoming Service Bookings */}
        <div className="lg:col-span-5 space-y-5">
          <BentoCard variant="white" className="h-full flex flex-col">
            <div className="flex items-center justify-between mb-5 flex-shrink-0">
              <div>
                <h3 className="text-base font-display font-bold text-ink-primary">
                  Upcoming Services
                </h3>
                <p className="text-xs text-ink-secondary mt-0.5">
                  {activeCount} active booking{activeCount !== 1 ? "s" : ""}
                </p>
              </div>
              <Link
                to="/dashboard/requests"
                className="text-xs font-semibold text-brand hover:underline flex items-center gap-1"
              >
                View All
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-surface-border">
              {upcomingBookings.length === 0 ? (
                <div className="py-8 text-center text-sm text-ink-secondary">
                  No upcoming services. <Link to="/dashboard/book" className="text-brand font-semibold hover:underline">Book a service</Link> to get started.
                </div>
              ) : (
                upcomingBookings.map((r) => (
                  <Link
                    key={r._id}
                    to={`/dashboard/requests/${r._id}`}
                    className="px-2 py-3.5 flex flex-col gap-1.5 hover:bg-surface-muted/50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-semibold text-brand truncate">
                          {r.requestId}
                        </p>
                        <p className="text-xs text-ink-secondary truncate mt-0.5">
                          {r.category} · {r.serviceType.replace("_", " ")}
                        </p>
                      </div>
                      <StatusBadge status={r.status} size="sm" />
                    </div>
                    {r.scheduledDate && (
                      <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {new Date(r.scheduledDate).toLocaleDateString(undefined, {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    )}
                  </Link>
                ))
              )}
            </div>
          </BentoCard>
        </div>

        {/* Right Column: Recent Activity */}
        <div className="lg:col-span-4 space-y-5">
          <BentoCard variant="lavender" className="h-full flex flex-col">
            <div className="flex items-center justify-between mb-5 flex-shrink-0">
              <div>
                <h3 className="text-base font-display font-bold text-ink-primary">
                  Recent Activity
                </h3>
                <p className="text-xs text-ink-secondary mt-0.5">
                  Latest updates & notifications
                </p>
              </div>
              {unreadNotifs > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-brand-soft text-brand">
                  {unreadNotifs} unread
                </span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-surface-border">
              {recentActivity.length === 0 ? (
                <div className="py-8 text-center text-sm text-ink-secondary">
                  No recent activity.
                </div>
              ) : (
                recentActivity.map((a) => (
                  <div
                    key={a.id}
                    className="px-2 py-3.5 flex flex-col gap-1.5 hover:bg-surface-muted/50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink-primary truncate">
                          {a.title}
                        </p>
                        <p className="text-xs text-ink-secondary truncate mt-0.5">
                          {a.description}
                        </p>
                      </div>
                      {a.type === "booking" && a.status && (
                        <StatusBadge status={a.status} size="sm" />
                      )}
                      {a.type === "notification" && a.status === "unread" && (
                        <span className="w-2 h-2 rounded-full bg-brand shrink-0 mt-1" />
                      )}
                    </div>
                    <p className="text-[11px] text-ink-muted">
                      {new Date(a.time).toLocaleString(undefined, {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                ))
              )}
            </div>
          </BentoCard>
        </div>
      </div>

      {/* Bottom Row: Quick Actions / Service Management Overview */}
      <div className="bg-surface-card rounded-2xl border border-surface-border shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-surface-border flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-bold text-ink-primary">
              Quick Actions
            </h2>
            <p className="text-xs text-ink-secondary">
              Common tasks for managing your equipment & services
            </p>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-surface-border p-2">
          <Link
            to="/dashboard/book"
            className="px-5 py-4 flex flex-col items-center gap-2 text-center hover:bg-surface-muted/50 transition-colors"
          >
            <div className="w-11 h-11 rounded-xl bg-brand-soft text-brand flex items-center justify-center">
              <PlusCircle className="w-5 h-5" />
            </div>
            <span className="text-sm font-semibold text-ink-primary">Book Service</span>
            <span className="text-xs text-ink-secondary">Schedule a new visit</span>
          </Link>
          <Link
            to="/dashboard/equipment"
            className="px-5 py-4 flex flex-col items-center gap-2 text-center hover:bg-surface-muted/50 transition-colors"
          >
            <div className="w-11 h-11 rounded-xl bg-pastel-mint text-emerald-700 flex items-center justify-center">
              <Cpu className="w-5 h-5" />
            </div>
            <span className="text-sm font-semibold text-ink-primary">My Equipment</span>
            <span className="text-xs text-ink-secondary">{equipment.length} registered</span>
          </Link>
          <Link
            to="/dashboard/requests"
            className="px-5 py-4 flex flex-col items-center gap-2 text-center hover:bg-surface-muted/50 transition-colors"
          >
            <div className="w-11 h-11 rounded-xl bg-pastel-lavender text-indigo-700 flex items-center justify-center">
              <ClipboardList className="w-5 h-5" />
            </div>
            <span className="text-sm font-semibold text-ink-primary">All Bookings</span>
            <span className="text-xs text-ink-secondary">{requests.length} total</span>
          </Link>
          <Link
            to="/dashboard/business"
            className="px-5 py-4 flex flex-col items-center gap-2 text-center hover:bg-surface-muted/50 transition-colors"
          >
            <div className="w-11 h-11 rounded-xl bg-pastel-amber text-amber-800 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <span className="text-sm font-semibold text-ink-primary">Quotes / Invoices</span>
            <span className="text-xs text-ink-secondary">AMC & payments</span>
          </Link>
        </div>
      </div>
    </div>
  );
}