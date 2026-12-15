import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeDollarSign,
  Bell,
  CircleAlert,
  ClipboardCheck,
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
  ShieldCheck,
  UserRound,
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
  const [invoices, setInvoices] = useState([]);
  const [serviceRecords, setServiceRecords] = useState({
    feedback: [],
    warrantyClaims: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      api("/api/equipment"),
      api("/api/bookings"),
      api("/api/notifications?limit=10"),
      api("/api/invoices"),
      api("/api/customer/service-records"),
    ])
      .then(([eqRes, reqRes, notifRes, invoiceRes, recordsRes]) => {
        setEquipment(eqRes.equipment || []);
        setRequests(reqRes.requests || []);
        setNotifications(notifRes.notifications || []);
        setInvoices(invoiceRes.invoices || []);
        setServiceRecords({
          feedback: recordsRes.feedback || [],
          warrantyClaims: recordsRes.warrantyClaims || [],
        });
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

  const totalPaid = useMemo(
    () =>
      invoices.reduce((sum, invoice) => sum + Number(invoice.paidAmount || 0), 0),
    [invoices]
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
      label: "Paid to GENAC Fix",
      value: formatBdt(totalPaid),
      sub: `${invoices.filter((invoice) => invoice.paymentStatus === "Paid").length} paid invoices`,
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

  const quotationRequests = useMemo(
    () => requests.filter((request) => ["Quote Sent", "In Progress", "Completed", "Closed"].includes(request.status)),
    [requests]
  );

  const repairRequests = useMemo(
    () =>
      requests.filter((request) =>
        ["Inspection Report Submitted", "Quote Sent", "In Progress", "Waiting for Parts", "Pending", "Completed"].includes(request.status)
      ),
    [requests]
  );

  const warrantyClaims = serviceRecords.warrantyClaims;
  const openComplaints = serviceRecords.feedback.filter(
    (item) => item.isComplaint && item.complaintStatus !== "Resolved"
  );

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-8 bg-surface-subtle animate-pulse rounded-xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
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
      <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 p-4 rounded-2xl" role="alert">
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <BentoCard variant="white" className="flex min-h-[240px] sm:min-h-[280px] flex-col !p-4 sm:!p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-display font-bold text-ink-primary">Upcoming Services</h3>
              <p className="text-xs text-ink-secondary mt-0.5">
                {activeCount} active booking{activeCount !== 1 ? "s" : ""}
              </p>
            </div>
            <Link
              to="/dashboard/requests"
              className="text-xs font-semibold text-brand hover:underline flex items-center gap-1 shrink-0"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="mt-4 flex-1 divide-y divide-surface-border overflow-y-auto max-h-72">
            {upcomingBookings.length === 0 ? (
              <div className="py-8 text-center text-sm text-ink-secondary">
                No upcoming services. <Link to="/dashboard/book" className="text-brand font-semibold hover:underline">Book a service</Link> to get started.
              </div>
            ) : (
              upcomingBookings.map((request) => (
                <Link
                  key={request._id}
                  to={`/dashboard/requests/${request._id}`}
                  className="py-3 flex items-start justify-between gap-3 hover:bg-surface-muted/50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-brand truncate">{request.requestId}</p>
                    <p className="text-xs text-ink-secondary truncate mt-0.5">
                      {request.category} · {request.serviceType.replace("_", " ")}
                    </p>
                    {request.scheduledAt && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-ink-muted">
                        <Clock className="w-3 h-3 shrink-0" />
                        {new Date(request.scheduledAt).toLocaleString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    )}
                  </div>
                  <StatusBadge status={request.status} size="sm" />
                </Link>
              ))
            )}
          </div>
        </BentoCard>

        <BentoCard variant="lavender" className="flex min-h-[240px] sm:min-h-[280px] flex-col !p-4 sm:!p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-display font-bold text-ink-primary">Recent Activity</h3>
              <p className="text-xs text-ink-secondary mt-0.5">Latest updates and notifications</p>
            </div>
            {unreadNotifs > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-brand-soft text-brand shrink-0">
                {unreadNotifs} unread
              </span>
            )}
          </div>
          <div className="mt-4 flex-1 divide-y divide-surface-border overflow-y-auto max-h-72">
            {recentActivity.length === 0 ? (
              <div className="py-8 text-center text-sm text-ink-secondary">No recent activity.</div>
            ) : (
              recentActivity.map((activity) => (
                <div key={activity.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink-primary truncate">{activity.title}</p>
                    <p className="text-xs text-ink-secondary truncate mt-0.5">{activity.description}</p>
                    <p className="text-[11px] text-ink-muted mt-1">
                      {new Date(activity.time).toLocaleString(undefined, {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  {activity.type === "booking" && activity.status && (
                    <StatusBadge status={activity.status} size="sm" />
                  )}
                  {activity.type === "notification" && activity.status === "unread" && (
                    <span className="w-2 h-2 rounded-full bg-brand shrink-0 mt-1" />
                  )}
                </div>
              ))
            )}
          </div>
        </BentoCard>

        <BentoCard variant="mint" className="!p-4 sm:!p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-display font-bold text-ink-primary">Equipment Breakdown</h3>
              <p className="text-xs text-ink-secondary mt-0.5">{equipment.length} registered units</p>
            </div>
            <Cpu className="w-5 h-5 text-ink-muted shrink-0" />
          </div>
          {equipment.length === 0 ? (
            <p className="py-6 text-sm text-ink-secondary">No equipment registered yet.</p>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-surface-card/70 border border-surface-border p-3">
                <p className="text-xs text-ink-secondary">AC Units</p>
                <p className="text-xl font-display font-bold text-ink-primary">{acEquipment}</p>
              </div>
              <div className="rounded-xl bg-surface-card/70 border border-surface-border p-3">
                <p className="text-xs text-ink-secondary">Generators</p>
                <p className="text-xl font-display font-bold text-ink-primary">{genEquipment}</p>
              </div>
            </div>
          )}
        </BentoCard>

        <BentoCard variant="amber" className="!p-4 sm:!p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-display font-bold text-ink-primary">Service Status</h3>
              <p className="text-xs text-ink-secondary mt-0.5">{requests.length} total bookings</p>
            </div>
            <ClipboardList className="w-5 h-5 text-ink-muted shrink-0" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {[
              ["Pending / Quote", statusCounts.pending, "bg-amber-500"],
              ["In Progress", statusCounts.inProgress, "bg-blue-500"],
              ["Completed", statusCounts.completed, "bg-emerald-500"],
              ["Cancelled", statusCounts.cancelled, "bg-rose-500"],
            ].map(([label, count, color]) => (
              <div key={label} className="rounded-xl bg-surface-card/70 border border-surface-border p-3">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${color}`} />
                  <span className="text-[11px] text-ink-secondary">{label}</span>
                </div>
                <p className="mt-1 text-lg font-display font-bold text-ink-primary">{count}</p>
              </div>
            ))}
          </div>
        </BentoCard>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <BentoCard variant="white" className="space-y-3 !p-4 sm:!p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-display font-bold text-ink-primary">Reports & Repair Tracking</h2>
              <p className="text-xs text-ink-secondary mt-0.5">Inspection, quotation, and repair progress</p>
            </div>
            <ClipboardCheck className="w-5 h-5 text-brand" />
          </div>
          {repairRequests.length === 0 ? (
            <p className="text-sm text-ink-secondary py-4">No active repair workflow yet.</p>
          ) : (
            <div className="divide-y divide-surface-border">
              {repairRequests.slice(0, 4).map((request) => (
                <Link
                  key={request._id}
                  to={`/dashboard/requests/${request._id}`}
                  className="py-3 flex items-center justify-between gap-3 hover:text-brand"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink-primary truncate">{request.requestId}</p>
                    <p className="text-xs text-ink-secondary truncate">
                      {request.equipmentId?.brand} {request.equipmentId?.model} · {request.serviceType?.replace("_", " ")}
                    </p>
                  </div>
                  <StatusBadge status={request.status} size="sm" />
                </Link>
              ))}
            </div>
          )}
          <Link to="/dashboard/requests" className="inline-flex text-xs font-semibold text-brand hover:underline">
            View full repair history →
          </Link>
        </BentoCard>

        <BentoCard variant="lavender" className="space-y-3 !p-4 sm:!p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-display font-bold text-ink-primary">Quotations & Invoices</h2>
              <p className="text-xs text-ink-secondary mt-0.5">Approval, payment, and warranty information</p>
            </div>
            <BadgeDollarSign className="w-5 h-5 text-brand" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-surface-card border border-surface-border">
              <p className="text-lg font-display font-bold text-ink-primary">{quotationRequests.length}</p>
              <p className="text-[11px] text-ink-secondary">Service quotations</p>
            </div>
            <div className="p-3 rounded-xl bg-surface-card border border-surface-border">
              <p className="text-lg font-display font-bold text-ink-primary">{invoices.length}</p>
              <p className="text-[11px] text-ink-secondary">Invoices</p>
            </div>
            <div className="p-3 rounded-xl bg-surface-card border border-surface-border">
              <p className="text-lg font-display font-bold text-ink-primary">{invoices.filter((invoice) => invoice.balanceDue > 0).length}</p>
              <p className="text-[11px] text-ink-secondary">Payment due</p>
            </div>
            <div className="p-3 rounded-xl bg-surface-card border border-surface-border">
              <p className="text-lg font-display font-bold text-ink-primary">{warrantyClaims.length}</p>
              <p className="text-[11px] text-ink-secondary">Warranty claims</p>
            </div>
          </div>
          <Link to="/dashboard/business" className="inline-flex text-xs font-semibold text-brand hover:underline">
            Open quotations and invoices →
          </Link>
        </BentoCard>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <BentoCard variant="mint" className="space-y-2 !p-4">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-surface-card border border-surface-border flex items-center justify-center text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-display font-bold text-ink-primary">Warranty</h2>
              <p className="text-xs text-ink-secondary">{warrantyClaims.length} claims submitted</p>
            </div>
          </div>
          <Link to="/dashboard/account" className="inline-flex text-xs font-semibold text-brand hover:underline">Manage warranty →</Link>
        </BentoCard>

        <BentoCard variant="rose" className="space-y-2 !p-4">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-surface-card border border-surface-border flex items-center justify-center text-rose-700 dark:text-rose-300">
              <CircleAlert className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-display font-bold text-ink-primary">Complaints</h2>
              <p className="text-xs text-ink-secondary">{openComplaints.length} open complaints</p>
            </div>
          </div>
          <Link to="/dashboard/account" className="inline-flex text-xs font-semibold text-brand hover:underline">Open support →</Link>
        </BentoCard>

        <BentoCard variant="amber" className="space-y-2 !p-4">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-surface-card border border-surface-border flex items-center justify-center text-amber-700 dark:text-amber-300">
              <Bell className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-display font-bold text-ink-primary">Notifications</h2>
              <p className="text-xs text-ink-secondary">{unreadNotifs} unread updates</p>
            </div>
          </div>
          <Link to="/dashboard/account" className="inline-flex text-xs font-semibold text-brand hover:underline">View notifications →</Link>
        </BentoCard>
      </div>

      <div className="bg-surface-card rounded-2xl border border-surface-border shadow-sm p-4 sm:p-5">
        <div className="grid lg:grid-cols-[minmax(220px,0.65fr)_minmax(0,1.35fr)] gap-4 lg:items-center">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center shrink-0">
              <UserRound className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-display font-bold text-ink-primary">Profile & Account</h2>
              <p className="text-xs text-ink-secondary truncate">{user?.name} · {user?.email}</p>
              <Link to="/dashboard/account" className="inline-flex mt-1 text-xs font-semibold text-brand hover:underline">
                Manage account →
              </Link>
            </div>
          </div>

          <div>
            <div className="mb-2">
              <h2 className="text-sm font-display font-bold text-ink-primary">Quick Actions</h2>
              <p className="text-[11px] text-ink-secondary">Common tasks for managing your equipment and services</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Link
            to="/dashboard/book"
            className="px-2 py-3 flex flex-col items-center gap-1.5 text-center rounded-xl hover:bg-surface-muted/50 transition-colors"
          >
            <div className="w-9 h-9 rounded-xl bg-brand-soft text-brand flex items-center justify-center">
              <PlusCircle className="w-4 h-4" />
            </div>
            <span className="text-xs font-semibold text-ink-primary">Book Service</span>
          </Link>
          <Link
            to="/dashboard/equipment"
            className="px-2 py-3 flex flex-col items-center gap-1.5 text-center rounded-xl hover:bg-surface-muted/50 transition-colors"
          >
            <div className="w-9 h-9 rounded-xl bg-pastel-mint text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <Cpu className="w-4 h-4" />
            </div>
            <span className="text-xs font-semibold text-ink-primary">My Equipment</span>
          </Link>
          <Link
            to="/dashboard/requests"
            className="px-2 py-3 flex flex-col items-center gap-1.5 text-center rounded-xl hover:bg-surface-muted/50 transition-colors"
          >
            <div className="w-9 h-9 rounded-xl bg-pastel-lavender text-indigo-700 dark:text-indigo-300 flex items-center justify-center">
              <ClipboardList className="w-4 h-4" />
            </div>
            <span className="text-xs font-semibold text-ink-primary">All Bookings</span>
          </Link>
          <Link
            to="/dashboard/business"
            className="px-2 py-3 flex flex-col items-center gap-1.5 text-center rounded-xl hover:bg-surface-muted/50 transition-colors"
          >
            <div className="w-9 h-9 rounded-xl bg-pastel-amber text-amber-800 dark:text-amber-300 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <span className="text-xs font-semibold text-ink-primary">Quotes / Invoices</span>
          </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}