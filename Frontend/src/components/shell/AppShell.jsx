import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  BarChart2,
  ChevronDown,
  ClipboardList,
  Cpu,
  DollarSign,
  ExternalLink,
  FileText,
  History,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PlusCircle,
  Settings,
  ShoppingCart,
  Tags,
  UserCog,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import ThemeToggle from "../ui/ThemeToggle";
import logoImg from "../../../Assets/logo.jpg";

const ROLE_LABELS = {
  customer: "Customer Portal",
  technician: "Technician Workspace",
  ac_manager: "AC Manager",
  generator_manager: "Generator Manager",
  owner: "Owner Executive",
  super_admin: "Super Admin",
};

const NAV_ICONS = {
  BarChart2,
  ClipboardList,
  Cpu,
  DollarSign,
  FileText,
  History,
  Home,
  LayoutDashboard,
  Package,
  PlusCircle,
  Settings,
  ShoppingCart,
  Tags,
  UserCog,
  Users,
  Wrench,
};

export default function AppShell({
  navGroups = [],
  activeTab,
  onSelectTab,
  title,
  subtitle,
  roleLabel,
  headerActions,
  children,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const resolvedRoleLabel =
    roleLabel || ROLE_LABELS[user?.role] || "Portal";

  const initials = (user?.name || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  async function handleLogout() {
    setProfileOpen(false);
    setSidebarOpen(false);
    await logout();
    navigate("/login");
  }

  function renderNavItem(item) {
    const itemKey = item.key ?? item.id ?? item.to ?? item.label;
    const Icon = typeof item.icon === "string" ? NAV_ICONS[item.icon] : item.icon;
    const baseCls =
      "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150";
    const activeCls =
      "bg-surface-subtle text-ink-primary font-semibold shadow-[inset_2px_0_0_rgb(var(--accent))]";
    const inactiveCls =
      "text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle/60";

    if (item.to) {
      return (
        <NavLink
          key={itemKey}
          to={item.to}
          end={item.end}
          onClick={() => setSidebarOpen(false)}
          className={({ isActive }) =>
            `${baseCls} ${isActive ? activeCls : inactiveCls}`
          }
        >
          {Icon && <Icon className="w-4 h-4 shrink-0" />}
          <span className="truncate">{item.label}</span>
        </NavLink>
      );
    }

    const isActive = activeTab === itemKey;
    return (
      <button
        key={itemKey}
        type="button"
        onClick={() => {
          onSelectTab?.(itemKey);
          setSidebarOpen(false);
        }}
        className={`${baseCls} text-left ${isActive ? activeCls : inactiveCls}`}
      >
        {Icon && <Icon className="w-4 h-4 shrink-0" />}
        <span className="truncate">{item.label}</span>
      </button>
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-surface-card">
      <div className="h-14 px-4 flex items-center justify-between shrink-0">
        <Link
          to="/"
          className="flex items-center gap-2.5 min-w-0"
          onClick={() => setSidebarOpen(false)}
        >
          <img
            src={logoImg}
            alt="GenacFix Logo"
            className="w-7 h-7 rounded-md object-contain bg-surface-card border border-surface-border p-0.5 shrink-0"
          />
          <span className="font-display font-bold text-sm tracking-[0.08em] text-ink-primary whitespace-nowrap">
            GENAC<span className="text-accent"> FIX</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation sidebar"
          className="lg:hidden p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-surface-subtle transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {navGroups.map((group, idx) => (
          <div key={group.label || idx} className="space-y-0.5">
            {group.label && (
              <p className="px-3 pb-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => renderNavItem(item))}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-surface-border shrink-0">
        <Link
          to="/"
          className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-ink-muted hover:text-ink-primary hover:bg-surface-subtle transition-colors"
        >
          <span>Public Website</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface-app text-ink-primary flex">
      <aside className="hidden lg:flex lg:w-56 lg:flex-col lg:fixed lg:inset-y-0 bg-surface-card border-r border-surface-border z-30">
        {sidebarContent}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[85vw] bg-surface-card h-full z-10 shadow-float border-r border-surface-border">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 lg:pl-56">
        <header className="sticky top-0 z-20 h-14 bg-surface-app/80 backdrop-blur-md border-b border-surface-border px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation sidebar"
              className="lg:hidden p-1.5 rounded-lg border border-surface-border bg-surface-card text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                {title && (
                  <h1 className="text-sm sm:text-base font-display font-semibold text-ink-primary truncate">
                    {title}
                  </h1>
                )}
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-surface-subtle text-ink-secondary border border-surface-border whitespace-nowrap">
                  {resolvedRoleLabel}
                </span>
              </div>
              {subtitle && (
                <p className="hidden md:block text-xs text-ink-secondary truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerActions}

            <ThemeToggle />

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-expanded={profileOpen}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-md border border-surface-border bg-surface-card hover:bg-surface-subtle transition-colors"
              >
                <span className="w-7 h-7 rounded bg-brand text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {initials || "U"}
                </span>
                <span className="hidden md:block text-xs font-semibold text-ink-primary max-w-[120px] truncate">
                  {user?.name || "Account"}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-ink-muted shrink-0" />
              </button>

              {profileOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setProfileOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-2 w-56 bg-surface-card rounded-xl border border-surface-border shadow-float p-1.5 z-50">
                    <div className="px-3 py-2.5 border-b border-surface-border">
                      <p className="text-xs font-semibold text-ink-primary truncate">
                        {user?.name}
                      </p>
                      <p className="text-xs text-ink-secondary truncate">
                        {user?.email}
                      </p>
                      <span className="inline-block mt-1.5 px-2 py-0.5 rounded-md text-xs font-semibold bg-brand-soft text-brand dark:text-blue-300">
                        {resolvedRoleLabel}
                      </span>
                    </div>
                    <Link
                      to="/"
                      onClick={() => setProfileOpen(false)}
                      className="mt-1 flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      View Public Website
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Logout
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div key={activeTab} className="fade-in">{children}</div>
        </main>
      </div>
    </div>
  );
}