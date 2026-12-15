import { NavLink } from "react-router-dom";
import { LayoutDashboard, Wrench, PlusCircle, ClipboardList, FileText } from "lucide-react";

const LINKS = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/dashboard/equipment", label: "My Equipment", icon: Wrench },
  { to: "/dashboard/book", label: "Book Service", icon: PlusCircle },
  { to: "/dashboard/requests", label: "My Bookings", icon: ClipboardList },
  { to: "/dashboard/business", label: "Quotes, Invoices & AMC", icon: FileText },
];

export default function DashboardLayout({ children }) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex flex-col md:flex-row gap-6 lg:gap-8">
        <aside className="md:w-60 shrink-0">
          <p className="hidden md:block text-xs font-semibold uppercase tracking-wider text-ink-secondary px-4 mb-2.5">
            Customer Portal
          </p>
          <nav
            aria-label="Customer portal navigation"
            className="flex md:flex-col gap-2 overflow-x-auto pb-2 md:pb-0"
          >
            {LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full text-sm font-medium whitespace-nowrap transition-all duration-200 border ${
                      isActive
                        ? "bg-ink-primary text-white border-ink-primary shadow-sm"
                        : "bg-surface-card text-ink-secondary border-surface-border hover:text-ink-primary hover:border-ink-primary/40"
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </aside>
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </div>
  );
}
