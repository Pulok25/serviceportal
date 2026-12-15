import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  Wrench,
  ClipboardList,
  Users,
  Tags,
  ShoppingCart,
  UserCog,
  History,
  Settings,
  Bell,
  ChevronDown,
  LogOut,
  ExternalLink,
  Menu,
  X,
  Plus,
  Pencil,
  Trash2,
  Image as ImageIcon,
  Search,
  DollarSign,
  TrendingUp,
  Activity,
  ArrowRight,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import logoImg from "../../../Assets/logo.jpg";
import ProcurementPanel from "../../components/portal/ProcurementPanel";
import BusinessOpsPanel from "../../components/portal/BusinessOpsPanel";
import AdminProductModal from "../../components/admin/AdminProductModal";
import AdminServiceModal from "../../components/admin/AdminServiceModal";
import TechnicianAvatar from "../../components/portal/TechnicianAvatar";

const ROLE_LABEL = {
  super_admin: "Super Admin",
  owner: "Owner",
  ac_manager: "AC Manager",
  generator_manager: "Generator Manager",
  technician: "Technician",
};

const EMPTY_STAFF = {
  name: "",
  email: "",
  password: "",
  phone: "",
  role: "technician",
  techQualifications: ["AC"],
};

const NAV_ITEMS = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, group: "Main" },
  { key: "products", label: "Products", icon: Package, group: "Main" },
  { key: "services", label: "Services", icon: Wrench, group: "Main" },
  { key: "orders", label: "Orders", icon: ClipboardList, group: "Main" },
  { key: "customers", label: "Customers", icon: Users, group: "Main" },
  { key: "categories", label: "Categories", icon: Tags, group: "Main" },
  { key: "procurement", label: "Procurement", icon: ShoppingCart, group: "Operations" },
  { key: "staff", label: "Staff", icon: UserCog, group: "Operations" },
  { key: "audit", label: "Audit Log", icon: History, group: "System" },
  { key: "settings", label: "Settings", icon: Settings, group: "System" },
];

function Notice({ tone, children }) {
  const cls =
    tone === "error"
      ? "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300"
      : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300";
  return (
    <div role="alert" className={`p-3.5 rounded-2xl border text-sm ${cls}`}>
      {children}
    </div>
  );
}

function formatBdt(value) {
  const num = Number(value || 0);
  return `৳ ${num.toLocaleString("en-US")}`;
}

export default function AdminConsole({ initialTab = "dashboard", onTabChange }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState(initialTab);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [photoVersion, setPhotoVersion] = useState(0);

  useEffect(() => {
    if (initialTab && initialTab !== tab) {
      setTab(initialTab);
    }
  }, [initialTab]);

  const changeTab = (newTab) => {
    setTab(newTab);
    onTabChange?.(newTab);
  };

  // Core data states
  const [parts, setParts] = useState([]);
  const [services, setServices] = useState([]);
  const [opReport, setOpReport] = useState(null);
  const [finReport, setFinReport] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [movements, setMovements] = useState([]);
  const [staff, setStaff] = useState([]);
  const [settings, setSettings] = useState(null);
  const [logs, setLogs] = useState([]);

  // Filters & forms
  const [productQuery, setProductQuery] = useState("");
  const [productCategoryFilter, setProductCategoryFilter] = useState("All");
  const [serviceCategoryFilter, setServiceCategoryFilter] = useState("All");
  const [adjust, setAdjust] = useState({ partId: "", delta: 0, reason: "" });
  const [form, setForm] = useState(EMPTY_STAFF);

  // Modals
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadOverviewData() {
    const endpoints = [
      { key: "parts", path: "/api/catalog/parts" },
      { key: "services", path: "/api/catalog/service-types" },
      { key: "operational", path: "/api/reports/operational" },
      { key: "financial", path: "/api/reports/financial" },
      { key: "notifications", path: "/api/notifications" },
      { key: "audit", path: "/api/admin/audit-logs?limit=15" },
    ];

    const results = await Promise.allSettled(endpoints.map((ep) => api(ep.path)));
    const errors = [];

    results.forEach((res, idx) => {
      const ep = endpoints[idx];
      if (res.status === "rejected") {
        // Gracefully ignore 404 on optional report endpoints when running against an older backend
        if ((ep.key === "operational" || ep.key === "financial") && res.reason?.status === 404) {
          return;
        }
        errors.push(`${ep.path}: ${res.reason?.message || "Request failed"}`);
        return;
      }
      const val = res.value;
      if (ep.key === "parts") setParts(val.parts || []);
      else if (ep.key === "services") setServices(val.serviceTypes || []);
      else if (ep.key === "operational") setOpReport(val.report || null);
      else if (ep.key === "financial") setFinReport(val.report || null);
      else if (ep.key === "notifications") setNotifications(val.notifications || []);
      else if (ep.key === "audit") setLogs(val.logs || []);
    });

    if (errors.length > 0) {
      setError(errors.join(" | "));
    }
  }

  async function loadProductsData() {
    const [pRes, mRes] = await Promise.allSettled([
      api("/api/catalog/parts"),
      api("/api/catalog/stock-movements"),
    ]);
    if (pRes.status === "fulfilled") setParts(pRes.value.parts || []);
    else setError(pRes.reason?.message || "Failed to load products");
    if (mRes.status === "fulfilled") setMovements(mRes.value.movements || []);
  }

  async function loadServicesData() {
    const sRes = await api("/api/catalog/service-types");
    setServices(sRes.serviceTypes || []);
  }

  async function loadStaff() {
    const res = await api("/api/admin/staff");
    setStaff(res.staff || []);
  }

  useEffect(() => {
    setError("");
    if (tab === "dashboard") {
      loadOverviewData();
    } else if (tab === "products") {
      loadProductsData().catch((e) => setError(e.message));
    } else if (tab === "services") {
      loadServicesData().catch((e) => setError(e.message));
    } else if (tab === "categories") {
      Promise.all([loadProductsData(), loadServicesData()]).catch((e) => setError(e.message));
    } else if (tab === "staff") {
      loadStaff().catch((e) => setError(e.message));
    } else if (tab === "settings") {
      api("/api/admin/settings")
        .then((r) => setSettings(r.settings))
        .catch((e) => setError(e.message));
    } else if (tab === "audit") {
      api("/api/admin/audit-logs?limit=100")
        .then((r) => setLogs(r.logs || []))
        .catch((e) => setError(e.message));
    }
  }, [tab]);

  async function run(fn, successText) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
      if (successText) setMessage(successText);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteProduct(product) {
    if (!window.confirm(`Remove "${product.name}" from the active catalog?`)) return;
    await run(async () => {
      await api(`/api/catalog/parts/${product._id}`, { method: "DELETE" });
      await loadOverviewData();
    }, "Product removed from active catalog.");
  }

  async function submitAdjustment(e) {
    e.preventDefault();
    if (!adjust.partId) return;
    await run(async () => {
      await api(`/api/catalog/parts/${adjust.partId}/adjust-stock`, {
        method: "POST",
        body: { delta: Number(adjust.delta), reason: adjust.reason },
      });
      setAdjust({ partId: "", delta: 0, reason: "" });
      await loadProductsData();
    }, "Stock adjusted and movement recorded.");
  }

  function createStaff(e) {
    e.preventDefault();
    run(async () => {
      const body = { ...form };
      if (form.role !== "technician") delete body.techQualifications;
      await api("/api/admin/staff", { method: "POST", body });
      setForm(EMPTY_STAFF);
      await loadStaff();
    }, "Account created.");
  }

  function toggleActive(member) {
    run(async () => {
      await api(`/api/admin/staff/${member._id}/status`, {
        method: "PATCH",
        body: { isActive: !member.isActive },
      });
      await loadStaff();
    }, member.isActive ? "Account deactivated." : "Account activated.");
  }

  function uploadTechnicianPhoto(member, file) {
    if (!file) return;
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setError("Only JPEG, PNG, and WebP images are allowed for technician photos.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Technician profile photo must be 5 MB or smaller.");
      return;
    }
    run(async () => {
      const formData = new FormData();
      formData.append("photo", file);
      await api(`/api/admin/staff/${member._id}/photo`, {
        method: "POST",
        body: formData,
      });
      setPhotoVersion((v) => v + 1);
      await loadStaff();
    }, `Updated profile photo for ${member.name}.`);
  }

  function saveSettings(e) {
    e.preventDefault();
    run(async () => {
      const res = await api("/api/admin/settings", {
        method: "PATCH",
        body: {
          scheduledVisitFee: Number(settings.scheduledVisitFee),
          emergencyVisitFee: Number(settings.emergencyVisitFee),
          headTechnicianCharge: Number(settings.headTechnicianCharge ?? 1000),
          labourCharge: Number(settings.labourCharge ?? 800),
          emergencyStartHour: settings.emergencyStartHour,
          emergencyEndHour: settings.emergencyEndHour,
          paymentNumber: settings.paymentNumber || "",
          whatsappNumber: settings.whatsappNumber || "",
          vatRate: settings.vatRate === null || settings.vatRate === "" ? null : Number(settings.vatRate),
        },
      });
      setSettings(res.settings);
    }, "Settings saved.");
  }

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  const filteredParts = useMemo(() => {
    return parts.filter((p) => {
      if (productCategoryFilter !== "All" && p.category !== productCategoryFilter) return false;
      if (!productQuery.trim()) return true;
      const q = productQuery.toLowerCase();
      return (
        p.name?.toLowerCase().includes(q) ||
        p.brand?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.oemPartNumber?.toLowerCase().includes(q)
      );
    });
  }, [parts, productQuery, productCategoryFilter]);

  const filteredServices = useMemo(() => {
    return services.filter(
      (s) => serviceCategoryFilter === "All" || s.category === serviceCategoryFilter
    );
  }, [services, serviceCategoryFilter]);

  const unreadNotifs = notifications.filter((n) => !n.isRead).length;
  const activeNavLabel = NAV_ITEMS.find((n) => n.key === tab)?.label || "Dashboard";
  const firstName = user?.name?.split(" ")[0] || "Admin";
  const initials = (user?.name || "SA")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const acPartsCount = parts.filter((p) => p.category === "AC").length;
  const genPartsCount = parts.filter((p) => p.category === "Generator").length;
  const totalPartsCount = parts.length || 1;
  const acSharePct = Math.round((acPartsCount / totalPartsCount) * 100);
  const genSharePct = parts.length ? 100 - acSharePct : 0;
  const inStockCount = parts.filter((p) => (p.availableStock ?? p.stockQuantity ?? 0) > 0).length;
  const inStockPct = parts.length ? Math.round((inStockCount / parts.length) * 100) : 0;

  const stats = [
    {
      label: "Total Products",
      value: parts.length,
      sub: `${opReport?.outOfStockCount ?? 0} out of stock`,
      icon: Package,
      tone: "bg-brand-soft text-brand",
    },
    {
      label: "Total Services",
      value: services.length,
      sub: "AC & Generator catalog",
      icon: Wrench,
      tone: "bg-pastel-mint text-emerald-700 dark:text-emerald-300",
    },
    {
      label: "Total Orders",
      value: opReport?.totalRequests ?? "—",
      sub: `${opReport?.openRequests ?? 0} open requests`,
      icon: ClipboardList,
      tone: "bg-pastel-lavender text-indigo-700 dark:text-indigo-300",
    },
    {
      label: "Total Revenue",
      value: finReport ? formatBdt(finReport.totalCollected) : "—",
      sub: finReport ? `${formatBdt(finReport.totalInvoiced)} invoiced` : "Financial summary",
      icon: TrendingUp,
      tone: "bg-pastel-amber text-amber-800 dark:text-amber-300",
    },
  ];

  function openAddProduct() {
    setEditingProduct(null);
    setProductModalOpen(true);
  }

  function openEditProduct(product) {
    setEditingProduct(product);
    setProductModalOpen(true);
  }

  function openAddService() {
    setEditingService(null);
    setServiceModalOpen(true);
  }

  function openEditService(service) {
    setEditingService(service);
    setServiceModalOpen(true);
  }

  return (
    <div className="min-h-screen bg-surface-subtle/60 text-ink-primary flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-16 bg-surface-card border-b border-surface-border px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Toggle navigation sidebar"
            className="lg:hidden p-2 rounded-xl border border-surface-border text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <img
              src={logoImg}
              alt="GenacFix Logo"
              className="w-8 h-8 rounded-xl object-contain bg-surface-card border border-surface-border p-0.5"
            />
            <span className="font-display font-bold text-base tracking-tight text-ink-primary whitespace-nowrap">
              GENAC <span className="editorial-accent text-lg">Fix</span>
            </span>
          </Link>

          <span aria-hidden="true" className="hidden sm:block h-5 w-px bg-surface-border" />

          <div className="hidden sm:flex items-center gap-2 min-w-0">
            <span className="text-sm font-semibold text-ink-primary truncate">{activeNavLabel}</span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-surface-subtle text-ink-secondary border border-surface-border">
              Super Admin Workspace
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Notification Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setProfileOpen(false);
              }}
              aria-label="Notifications"
              className="relative p-2 rounded-full border border-surface-border bg-surface-card text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifs > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-brand text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadNotifs > 9 ? "9+" : unreadNotifs}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-surface-card rounded-2xl border border-surface-border shadow-float p-3 z-50 space-y-2">
                <div className="flex items-center justify-between px-1 pb-1 border-b border-surface-border">
                  <span className="text-xs font-semibold text-ink-primary">Notifications</span>
                  <span className="text-[11px] text-ink-secondary">{notifications.length} total</span>
                </div>
                <div className="max-h-64 overflow-y-auto space-y-1.5">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-ink-secondary py-4 text-center">No recent notifications.</p>
                  ) : (
                    notifications.slice(0, 6).map((n) => (
                      <div
                        key={n._id}
                        className={`p-2.5 rounded-xl text-xs border ${
                          n.isRead
                            ? "bg-surface-card border-surface-border text-ink-secondary"
                            : "bg-brand-soft/60 border-brand/20 text-ink-primary"
                        }`}
                      >
                        <p className="font-medium">{n.title || n.message}</p>
                        {n.title && n.message && <p className="text-ink-secondary mt-0.5">{n.message}</p>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((v) => !v);
                setNotifOpen(false);
              }}
              className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border border-surface-border bg-surface-card hover:bg-surface-subtle transition-colors"
            >
              <span className="w-7 h-7 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center">
                {initials}
              </span>
              <span className="hidden md:block text-xs font-semibold text-ink-primary max-w-[120px] truncate">
                {user?.name || "Super Admin"}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-ink-secondary" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-surface-card rounded-2xl border border-surface-border shadow-float p-2 z-50">
                <div className="px-3 py-2 border-b border-surface-border">
                  <p className="text-xs font-semibold text-ink-primary truncate">{user?.name}</p>
                  <p className="text-[11px] text-ink-secondary truncate">{user?.email}</p>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-brand-soft text-brand">
                    Super Admin
                  </span>
                </div>
                <Link
                  to="/"
                  onClick={() => setProfileOpen(false)}
                  className="mt-1 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  View Public Website
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 flex min-h-0 relative">
        {/* Mobile Backdrop */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-black/30 lg:hidden"
          />
        )}

        {/* Left Sidebar */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-surface-card border-r border-surface-border flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="p-4 space-y-6 overflow-y-auto">
            {["Main", "Operations", "System"].map((group) => (
              <div key={group} className="space-y-1">
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-2">
                  {group}
                </p>
                {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        changeTab(item.key);
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${
                        active
                          ? "bg-brand-soft text-ink-primary font-semibold"
                          : "text-ink-secondary font-medium hover:bg-surface-muted hover:text-ink-primary"
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? "text-brand" : "text-ink-muted"}`} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="p-4 border-t border-surface-border space-y-2">
            <div className="rounded-2xl bg-surface-muted border border-surface-border p-3 space-y-1.5">
              <p className="text-[11px] font-semibold text-brand flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Quick Actions
              </p>
              <button
                type="button"
                onClick={() => {
                  openAddProduct();
                  setSidebarOpen(false);
                }}
                className="w-full flex items-center justify-between text-xs text-ink-primary hover:text-brand py-1 font-medium"
              >
                <span>Add New Product</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  openAddService();
                  setSidebarOpen(false);
                }}
                className="w-full flex items-center justify-between text-xs text-ink-primary hover:text-brand py-1 font-medium"
              >
                <span>Add New Service</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  changeTab("settings");
                  setSidebarOpen(false);
                }}
                className="w-full flex items-center justify-between text-xs text-ink-primary hover:text-brand py-1 font-medium"
              >
                <span>System Settings</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] text-ink-muted px-1">GenacFix Admin Portal</p>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {error && <Notice tone="error">{error}</Notice>}
          {message && <Notice>{message}</Notice>}

          {/* DASHBOARD OVERVIEW */}
          {tab === "dashboard" && (
            <div className="space-y-6">
              {/* Welcome Heading */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-display font-bold text-ink-primary tracking-tight">
                    Welcome back, {firstName}
                  </h1>
                  <p className="text-sm text-ink-secondary mt-1">
                    Manage your products, service pricing, orders, and operations from one workspace.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button type="button" onClick={openAddService} className="btn-pill-outline !py-2.5 !px-4">
                    <Plus className="w-4 h-4" />
                    Add New Service
                  </button>
                  <button type="button" onClick={openAddProduct} className="btn-pill-primary !py-2.5 !px-5">
                    <Plus className="w-4 h-4" />
                    Add New Product
                  </button>
                </div>
              </div>

              {/* Subtle Workspace Banner (inspired by reference top callout) */}
              {!bannerDismissed && (
                <div className="rounded-2xl bg-pastel-lavender/60 border border-surface-border px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-sm text-ink-primary">
                    <span className="w-8 h-8 rounded-full bg-surface-card border border-surface-border flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4 text-brand" />
                    </span>
                    <span>
                      Upload product photos and update live service pricing directly from your Super Admin workspace.
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => changeTab("products")}
                      className="px-3.5 py-1.5 rounded-xl bg-surface-card border border-surface-border text-xs font-semibold text-ink-primary hover:bg-surface-subtle"
                    >
                      Open Catalog
                    </button>
                    <button
                      type="button"
                      onClick={() => setBannerDismissed(true)}
                      aria-label="Dismiss banner"
                      className="p-1.5 rounded-lg text-ink-secondary hover:text-ink-primary"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* 3-Column Bento Grid: Stacked Metrics + Catalog Distribution & Products + Activity */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left Column: Stacked Summary Metric Card */}
                <div className="lg:col-span-3 bg-surface-card rounded-2xl border border-surface-border shadow-sm overflow-hidden border-l-4 border-l-brand">
                  <div className="divide-y divide-surface-border">
                    {stats.map((s) => {
                      const Icon = s.icon;
                      return (
                        <div key={s.label} className="p-4 flex items-center gap-3.5">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${s.tone}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-lg font-display font-bold text-ink-primary leading-tight">
                              {s.value}
                            </p>
                            <p className="text-xs font-medium text-ink-secondary truncate">{s.label}</p>
                            <p className="text-[11px] text-ink-muted truncate">{s.sub}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Center Column: Product Management Overview + Category Mix */}
                <section className="lg:col-span-5 bg-surface-card rounded-2xl border border-surface-border shadow-sm overflow-hidden flex flex-col">
                  <div className="px-5 py-4 border-b border-surface-border flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-display font-bold text-ink-primary">
                        Product Management Overview
                      </h2>
                      <p className="text-xs text-ink-secondary">
                        {acPartsCount} AC · {genPartsCount} Generator ({parts.length} total)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openAddProduct}
                      className="btn-pill-soft !py-1.5 !px-3.5 text-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add New Product
                    </button>
                  </div>

                  {/* Category Distribution Bar */}
                  <div className="px-5 py-3 bg-surface-muted/50 border-b border-surface-border space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-medium text-ink-secondary">
                      <span>Generator ({genSharePct}%)</span>
                      <span>AC ({acSharePct}%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-surface-subtle overflow-hidden flex">
                      <div className="bg-brand h-full" style={{ width: `${genSharePct}%` }} />
                      <div className="bg-emerald-500 h-full" style={{ width: `${acSharePct}%` }} />
                    </div>
                  </div>

                  <div className="divide-y divide-surface-border flex-1">
                    {parts.length === 0 ? (
                      <div className="p-8 text-center text-sm text-ink-secondary">
                        No products yet. Click &ldquo;Add New Product&rdquo; to create your first item.
                      </div>
                    ) : (
                      parts.slice(0, 4).map((p) => (
                        <div key={p._id} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-surface-muted/50">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-surface-subtle border border-surface-border flex items-center justify-center overflow-hidden shrink-0">
                              {p.imageUrl ? (
                                <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                              ) : (
                                <ImageIcon className="w-4 h-4 text-ink-muted" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-ink-primary truncate">{p.name}</p>
                              <p className="text-xs text-ink-secondary truncate">
                                {p.brand} · {p.category} · Stock: {p.availableStock ?? p.stockQuantity}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="text-sm font-mono font-semibold text-ink-primary">
                              {formatBdt(p.unitPrice)}
                            </span>
                            <button
                              type="button"
                              onClick={() => openEditProduct(p)}
                              aria-label={`Edit ${p.name}`}
                              className="p-1.5 rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDeleteProduct(p)}
                              aria-label={`Delete ${p.name}`}
                              className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {parts.length > 4 && (
                    <div className="px-5 py-2.5 border-t border-surface-border bg-surface-muted/40">
                      <button
                        type="button"
                        onClick={() => changeTab("products")}
                        className="text-xs font-semibold text-brand hover:underline"
                      >
                        View all {parts.length} products →
                      </button>
                    </div>
                  )}
                </section>

                {/* Right Column: Activity & Action Items Card */}
                <section className="lg:col-span-4 bg-surface-card rounded-2xl border border-surface-border shadow-sm p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-base font-display font-bold text-ink-primary">Activity</h2>
                        <p className="text-xs text-ink-secondary">Operational snapshot</p>
                      </div>
                      <Activity className="w-4 h-4 text-brand" />
                    </div>

                    <button
                      type="button"
                      onClick={() => setTab("orders")}
                      className="w-full px-4 py-3 rounded-xl border border-surface-border bg-surface-muted/60 hover:bg-surface-subtle flex items-center justify-between text-xs font-semibold text-ink-primary transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-brand" />
                        {opReport?.openRequests ?? 0} OPEN SERVICE ORDERS
                      </span>
                      <ArrowRight className="w-4 h-4 text-ink-secondary" />
                    </button>

                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="p-3 rounded-xl bg-surface-muted/40 border border-surface-border">
                        <p className="text-lg font-display font-bold text-ink-primary">
                          {opReport?.completedRequests ?? "—"}
                        </p>
                        <p className="text-[11px] text-ink-secondary">Completed jobs</p>
                      </div>
                      <div className="p-3 rounded-xl bg-surface-muted/40 border border-surface-border">
                        <p className="text-lg font-display font-bold text-ink-primary">
                          {opReport?.activeAmcCount ?? "—"}
                        </p>
                        <p className="text-[11px] text-ink-secondary">Active AMCs</p>
                      </div>
                      <div className="p-3 rounded-xl bg-surface-muted/40 border border-surface-border">
                        <p className="text-lg font-display font-bold text-ink-primary">
                          {opReport?.partsRequestsPending ?? "—"}
                        </p>
                        <p className="text-[11px] text-ink-secondary">Parts requests</p>
                      </div>
                      <div className="p-3 rounded-xl bg-surface-muted/40 border border-surface-border">
                        <p className="text-lg font-display font-bold text-ink-primary">
                          {inStockPct}%
                        </p>
                        <p className="text-[11px] text-ink-secondary">Catalog in stock</p>
                      </div>
                    </div>
                  </div>

                  {logs.length > 0 && (
                    <div className="pt-3 border-t border-surface-border space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-ink-secondary">Recent Audit Events</span>
                        <button
                          type="button"
                          onClick={() => setTab("audit")}
                          className="text-[11px] font-semibold text-brand hover:underline"
                        >
                          See all
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {logs.slice(0, 3).map((l) => (
                          <div key={l._id} className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-mono text-ink-primary truncate">{l.action}</span>
                            <span className="text-ink-muted shrink-0">{l.actorRole}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              </div>

              {/* Bottom Row: Service Management Overview */}
              <section className="bg-surface-card rounded-2xl border border-surface-border shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-surface-border flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-display font-bold text-ink-primary">
                      Service Management Overview
                    </h2>
                    <p className="text-xs text-ink-secondary">
                      Active service offerings &amp; current pricing ({services.length})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTab("services")}
                      className="btn-pill-outline !py-1.5 !px-3.5 text-xs"
                    >
                      View All
                    </button>
                    <button
                      type="button"
                      onClick={openAddService}
                      className="btn-pill-primary !py-1.5 !px-4 text-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add New Service
                    </button>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-surface-border">
                  {services.length === 0 ? (
                    <div className="p-8 text-center text-sm text-ink-secondary md:col-span-2">
                      No services configured yet. Click &ldquo;Add New Service&rdquo; to add one.
                    </div>
                  ) : (
                    services.slice(0, 6).map((s) => (
                      <div
                        key={s._id}
                        className="px-5 py-3.5 flex items-center justify-between gap-3 border-b border-surface-border hover:bg-surface-muted/50"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-ink-primary truncate">{s.name}</p>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface-subtle text-ink-secondary border border-surface-border shrink-0">
                              {s.category}
                            </span>
                          </div>
                          <p className="text-xs text-ink-secondary truncate mt-0.5">
                            {s.description || `${s.code.replace("_", " ")} · ${s.defaultDurationMinutes} min`}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-sm font-mono font-semibold text-ink-primary">
                            {s.indicativePrice || "Not set"}
                          </span>
                          <button
                            type="button"
                            onClick={() => openEditService(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-surface-border text-xs font-medium text-ink-primary hover:bg-surface-subtle"
                          >
                            <Pencil className="w-3 h-3" />
                            Update Price
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          )}

          {/* PRODUCTS MANAGEMENT TAB */}
          {tab === "products" && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-display font-bold text-ink-primary">Product Management</h1>
                  <p className="text-sm text-ink-secondary">
                    Upload product images, update pricing, and manage spare parts stock.
                  </p>
                </div>
                <button type="button" onClick={openAddProduct} className="btn-pill-primary !py-2.5 !px-5">
                  <Plus className="w-4 h-4" />
                  Add New Product
                </button>
              </div>

              {/* Search & Category Filter */}
              <div className="bg-surface-card rounded-2xl border border-surface-border p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search by product name, brand, SKU, or OEM #..."
                    value={productQuery}
                    onChange={(e) => setProductQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 rounded-xl bg-surface-muted border border-surface-border text-sm focus:bg-surface-card focus:border-ink-primary focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-2">
                  {["All", "Generator", "AC"].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setProductCategoryFilter(cat)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                        productCategoryFilter === cat
                          ? "bg-ink-primary text-white border-ink-primary"
                          : "bg-surface-card text-ink-secondary border-surface-border hover:text-ink-primary"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Products Table */}
              <div className="bg-surface-card rounded-2xl border border-surface-border shadow-sm overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-surface-muted text-left text-xs text-ink-secondary border-b border-surface-border">
                    <tr>
                      <th className="p-4">Product</th>
                      <th className="p-4">Category</th>
                      <th className="p-4">SKU / OEM</th>
                      <th className="p-4">Stock</th>
                      <th className="p-4">Price</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border">
                    {filteredParts.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-sm text-ink-secondary">
                          No matching products found.
                        </td>
                      </tr>
                    ) : (
                      filteredParts.map((p) => {
                        const avail = p.availableStock ?? p.stockQuantity ?? 0;
                        return (
                          <tr key={p._id} className="hover:bg-surface-muted/40">
                            <td className="p-4">
                              <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-xl bg-surface-subtle border border-surface-border flex items-center justify-center overflow-hidden shrink-0">
                                  {p.imageUrl ? (
                                    <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                                  ) : (
                                    <ImageIcon className="w-5 h-5 text-ink-muted" />
                                  )}
                                </div>
                                <div>
                                  <p className="font-semibold text-ink-primary">{p.name}</p>
                                  <p className="text-xs text-ink-secondary">
                                    {p.brand}
                                    {p.importerName ? ` · Importer: ${p.importerName}` : ""}
                                    {p.batchNumber ? ` · Batch: ${p.batchNumber}` : ""}
                                    {p.description ? ` · ${p.description.slice(0, 60)}` : ""}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="p-4 text-ink-secondary">{p.category}</td>
                            <td className="p-4 font-mono text-xs text-ink-secondary">
                              {p.sku || p.oemPartNumber || "—"}
                            </td>
                            <td className="p-4">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                  avail > 0 ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300" : "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300"
                                }`}
                              >
                                {avail} in stock
                              </span>
                            </td>
                            <td className="p-4 font-mono font-semibold text-ink-primary">
                              {formatBdt(p.unitPrice)}
                            </td>
                            <td className="p-4 text-right whitespace-nowrap space-x-2">
                              <button
                                type="button"
                                onClick={() => openEditProduct(p)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-surface-border text-xs font-medium text-ink-primary hover:bg-surface-subtle"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDeleteProduct(p)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Delete
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Stock Adjustment & Recent Stock Movements */}
              <div className="grid lg:grid-cols-2 gap-6">
                <form
                  onSubmit={submitAdjustment}
                  className="bg-surface-card rounded-2xl border border-surface-border p-5 space-y-3"
                >
                  <h2 className="text-base font-display font-bold text-ink-primary">Manual Stock Adjustment</h2>
                  <select
                    required
                    value={adjust.partId}
                    onChange={(e) => setAdjust({ ...adjust, partId: e.target.value })}
                    className="input-rounded bg-surface-card border-surface-border"
                  >
                    <option value="">Select Product...</option>
                    {parts.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} (Stock: {p.stockQuantity})
                      </option>
                    ))}
                  </select>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      type="number"
                      required
                      placeholder="Delta (+10 or -2)"
                      value={adjust.delta}
                      onChange={(e) => setAdjust({ ...adjust, delta: e.target.value })}
                      className="input-rounded bg-surface-card border-surface-border"
                    />
                    <input
                      required
                      placeholder="Reason (e.g. Audit count)"
                      value={adjust.reason}
                      onChange={(e) => setAdjust({ ...adjust, reason: e.target.value })}
                      className="input-rounded bg-surface-card border-surface-border"
                    />
                  </div>
                  <button type="submit" disabled={busy} className="btn-pill-outline !py-2 !px-5">
                    Record Adjustment
                  </button>
                </form>

                <div className="bg-surface-card rounded-2xl border border-surface-border p-5 space-y-3">
                  <h2 className="text-base font-display font-bold text-ink-primary">Recent Stock Movements</h2>
                  <div className="max-h-52 overflow-y-auto divide-y divide-surface-border text-xs">
                    {movements.length === 0 ? (
                      <p className="text-ink-secondary py-4">No stock movements recorded yet.</p>
                    ) : (
                      movements.slice(0, 10).map((m) => (
                        <div key={m._id} className="py-2 flex items-center justify-between gap-2">
                          <div>
                            <span className="font-semibold text-ink-primary">{m.partId?.name || "Part"}</span>
                            <span className="text-ink-secondary ml-2">{m.movementType}</span>
                          </div>
                          <span
                            className={`font-mono font-bold ${
                              m.quantityDelta > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"
                            }`}
                          >
                            {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SERVICES MANAGEMENT TAB */}
          {tab === "services" && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-display font-bold text-ink-primary">Service Management</h1>
                  <p className="text-sm text-ink-secondary">
                    Add services, update descriptions, and manage current service prices.
                  </p>
                </div>
                <button type="button" onClick={openAddService} className="btn-pill-primary !py-2.5 !px-5">
                  <Plus className="w-4 h-4" />
                  Add New Service
                </button>
              </div>

              <div className="flex items-center gap-2">
                {["All", "AC", "Generator"].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setServiceCategoryFilter(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                      serviceCategoryFilter === cat
                        ? "bg-ink-primary text-white border-ink-primary"
                        : "bg-surface-card text-ink-secondary border-surface-border hover:text-ink-primary"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="bg-surface-card rounded-2xl border border-surface-border shadow-sm overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-surface-muted text-left text-xs text-ink-secondary border-b border-surface-border">
                    <tr>
                      <th className="p-4">Service Name</th>
                      <th className="p-4">Category</th>
                      <th className="p-4">Type Code</th>
                      <th className="p-4">Duration</th>
                      <th className="p-4">Current Price</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border">
                    {filteredServices.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-sm text-ink-secondary">
                          No services found in this category.
                        </td>
                      </tr>
                    ) : (
                      filteredServices.map((s) => (
                        <tr key={s._id} className="hover:bg-surface-muted/40">
                          <td className="p-4">
                            <p className="font-semibold text-ink-primary">{s.name}</p>
                            {s.description && (
                              <p className="text-xs text-ink-secondary mt-0.5 max-w-md">{s.description}</p>
                            )}
                          </td>
                          <td className="p-4">
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-subtle border border-surface-border">
                              {s.category}
                            </span>
                          </td>
                          <td className="p-4 font-mono text-xs text-ink-secondary">{s.code}</td>
                          <td className="p-4 text-xs text-ink-secondary">{s.defaultDurationMinutes} min</td>
                          <td className="p-4 font-mono font-semibold text-ink-primary">
                            {s.indicativePrice || "Not set"}
                          </td>
                          <td className="p-4 text-right">
                            <button
                              type="button"
                              onClick={() => openEditService(s)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-surface-border text-xs font-medium text-ink-primary hover:bg-surface-subtle"
                            >
                              <DollarSign className="w-3.5 h-3.5 text-brand" />
                              Edit / Update Price
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CATEGORIES TAB */}
          {tab === "categories" && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-display font-bold text-ink-primary">Categories</h1>
                <p className="text-sm text-ink-secondary">
                  Equipment and service categories supported across the GenacFix portal.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-6">
                {["AC", "Generator"].map((cat) => {
                  const catProducts = parts.filter((p) => p.category === cat);
                  const catServices = services.filter((s) => s.category === cat);
                  return (
                    <div
                      key={cat}
                      className="bg-surface-card rounded-2xl border border-surface-border p-6 shadow-sm space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <h2 className="text-lg font-display font-bold text-ink-primary">{cat} Division</h2>
                        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-brand-soft text-brand">
                          Active
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl bg-surface-muted border border-surface-border">
                          <p className="text-xs text-ink-secondary">Products</p>
                          <p className="text-2xl font-display font-bold mt-1">{catProducts.length}</p>
                        </div>
                        <div className="p-4 rounded-xl bg-surface-muted border border-surface-border">
                          <p className="text-xs text-ink-secondary">Services</p>
                          <p className="text-2xl font-display font-bold mt-1">{catServices.length}</p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setProductCategoryFilter(cat);
                            changeTab("products");
                          }}
                          className="btn-pill-outline !py-1.5 !px-3.5 text-xs"
                        >
                          Manage {cat} Products
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setServiceCategoryFilter(cat);
                            setTab("services");
                          }}
                          className="btn-pill-soft !py-1.5 !px-3.5 text-xs"
                        >
                          Manage {cat} Services
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ORDERS / CUSTOMERS / PROCUREMENT */}
          {tab === "orders" && <BusinessOpsPanel role="super_admin" initialSection="invoices" />}
          {tab === "customers" && <BusinessOpsPanel role="super_admin" initialSection="customers" />}
          {tab === "procurement" && <ProcurementPanel role="super_admin" />}

          {/* STAFF MANAGEMENT */}
          {tab === "staff" && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-display font-bold text-ink-primary">Staff &amp; Access Control</h1>
                <p className="text-sm text-ink-secondary">
                  Create technician or manager accounts and control portal access.
                </p>
              </div>
              <div className="grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-6">
                <div className="bg-surface-card rounded-2xl border border-surface-border shadow-sm overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-surface-muted text-left text-xs text-ink-secondary border-b border-surface-border">
                      <tr>
                        <th className="p-3.5">Name</th>
                        <th className="p-3.5">Role</th>
                        <th className="p-3.5">Status</th>
                        <th className="p-3.5"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-border">
                      {staff.map((m) => (
                        <tr key={m._id}>
                          <td className="p-3.5">
                            <div className="flex items-center gap-3">
                              {m.role === "technician" && (
                                <TechnicianAvatar technician={m} size="sm" cacheKey={photoVersion} />
                              )}
                              <div>
                                <div className="font-semibold text-ink-primary">{m.name}</div>
                                <div className="text-xs text-ink-secondary">{m.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="p-3.5 text-ink-secondary">{ROLE_LABEL[m.role] || m.role}</td>
                          <td className="p-3.5">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                m.isActive ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300" : "bg-surface-subtle text-ink-secondary"
                              }`}
                            >
                              {m.isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="p-3.5 text-right">
                            <div className="inline-flex items-center gap-3">
                              {m.role === "technician" && (
                                <label className="text-xs font-semibold text-ink-secondary hover:text-brand cursor-pointer">
                                  {m.hasProfilePhoto ? "Change photo" : "Upload photo"}
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                                    disabled={busy}
                                    className="sr-only"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      e.target.value = "";
                                      uploadTechnicianPhoto(m, f);
                                    }}
                                  />
                                </label>
                              )}
                              {m.role !== "super_admin" && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => toggleActive(m)}
                                  className="text-xs font-semibold text-brand hover:underline disabled:opacity-50"
                                >
                                  {m.isActive ? "Deactivate" : "Activate"}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <form
                  onSubmit={createStaff}
                  className="bg-surface-card rounded-2xl border border-surface-border shadow-sm p-6 space-y-3"
                >
                  <h2 className="text-base font-display font-bold text-ink-primary">Create Staff Account</h2>
                  <input
                    required
                    placeholder="Full name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="input-rounded bg-surface-card border-surface-border"
                  />
                  <input
                    required
                    type="email"
                    placeholder="Email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="input-rounded bg-surface-card border-surface-border"
                  />
                  <input
                    required
                    placeholder="Phone"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="input-rounded bg-surface-card border-surface-border"
                  />
                  <input
                    required
                    type="password"
                    minLength={8}
                    placeholder="Temporary password (min 8)"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="input-rounded bg-surface-card border-surface-border"
                  />
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="input-rounded bg-surface-card border-surface-border"
                  >
                    <option value="technician">Technician</option>
                    <option value="ac_manager">AC Manager</option>
                    <option value="generator_manager">Generator Manager</option>
                    <option value="owner">Owner</option>
                  </select>
                  {form.role === "technician" && (
                    <fieldset className="text-sm text-ink-primary space-y-1 pt-1">
                      <legend className="text-xs font-semibold text-ink-secondary">Qualifications</legend>
                      {["AC", "Generator"].map((q) => (
                        <label key={q} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={form.techQualifications.includes(q)}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                techQualifications: e.target.checked
                                  ? [...form.techQualifications, q]
                                  : form.techQualifications.filter((x) => x !== q),
                              })
                            }
                          />
                          {q}
                        </label>
                      ))}
                    </fieldset>
                  )}
                  <button type="submit" disabled={busy} className="btn-pill-primary w-full">
                    Create account
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* SETTINGS */}
          {tab === "settings" && settings && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-display font-bold text-ink-primary">System Settings</h1>
                <p className="text-sm text-ink-secondary">
                  Configure visit fees, technician charges, emergency hours, and contact numbers.
                </p>
              </div>
              <form
                onSubmit={saveSettings}
                className="bg-surface-card rounded-2xl border border-surface-border shadow-sm p-6 grid sm:grid-cols-2 gap-4"
              >
                {[
                  ["scheduledVisitFee", "Scheduled visit fee (BDT)", "number"],
                  ["emergencyVisitFee", "Emergency visit fee (BDT)", "number"],
                  ["headTechnicianCharge", "Head Technician Charge (BDT)", "number"],
                  ["labourCharge", "Labour Charge (BDT)", "number"],
                  ["emergencyStartHour", "Emergency start (HH:MM)", "text"],
                  ["emergencyEndHour", "Emergency end (HH:MM)", "text"],
                  ["paymentNumber", "bKash / Nagad number", "text"],
                  ["whatsappNumber", "WhatsApp number", "text"],
                ].map(([key, label, type]) => (
                  <label key={key} className="text-xs font-semibold text-ink-secondary">
                    {label}
                    <input
                      type={type}
                      value={settings[key] ?? ""}
                      onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
                      className="mt-1.5 input-rounded bg-surface-card border-surface-border font-normal text-ink-primary"
                    />
                  </label>
                ))}
                <div className="sm:col-span-2 pt-2">
                  <button type="submit" disabled={busy} className="btn-pill-primary">
                    Save settings
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* AUDIT LOG */}
          {tab === "audit" && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-display font-bold text-ink-primary">Audit Log</h1>
                <p className="text-sm text-ink-secondary">
                  Immutable trail of administrative, catalog, and security actions.
                </p>
              </div>
              <div className="bg-surface-card rounded-2xl border border-surface-border shadow-sm overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-surface-muted text-left text-ink-secondary border-b border-surface-border">
                    <tr>
                      <th className="p-3.5">When</th>
                      <th className="p-3.5">Actor</th>
                      <th className="p-3.5">Action</th>
                      <th className="p-3.5">Entity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border">
                    {logs.map((l) => (
                      <tr key={l._id}>
                        <td className="p-3.5 whitespace-nowrap">
                          {new Date(l.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}
                        </td>
                        <td className="p-3.5">
                          {l.actorId?.name || "—"} <span className="text-ink-muted">({l.actorRole})</span>
                        </td>
                        <td className="p-3.5 font-mono">{l.action}</td>
                        <td className="p-3.5">{l.entityType}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modals */}
      <AdminProductModal
        open={productModalOpen}
        product={editingProduct}
        onClose={() => setProductModalOpen(false)}
        onSaved={(msg) => {
          setMessage(msg);
          if (tab === "products") loadProductsData();
          else loadOverviewData();
        }}
      />

      <AdminServiceModal
        open={serviceModalOpen}
        service={editingService}
        onClose={() => setServiceModalOpen(false)}
        onSaved={(msg) => {
          setMessage(msg);
          if (tab === "services") loadServicesData();
          else loadOverviewData();
        }}
      />
    </div>
  );
}
