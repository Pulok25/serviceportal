import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, PhoneCall, LogOut, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import ThemeToggle from "./ui/ThemeToggle";
import { roleHomePath, bookingPath } from "../utils/routes";
import logoImg from "../../Assets/logo.jpg";

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await logout();
    setMobileOpen(false);
    navigate("/login");
  }

  const NAV = [
    { to: "/", label: "Home", end: true },
    { to: "/services", label: "Services & Pricing" },
    { to: "/products", label: "Parts Catalog" },
    { to: "/about", label: "About" },
  ];

  const navLinkClass = ({ isActive }) =>
    `relative py-1 text-sm whitespace-nowrap transition-colors ${
      isActive
        ? "text-ink-primary font-semibold after:absolute after:left-0 after:right-0 after:-bottom-[23px] after:h-[2px] after:bg-accent"
        : "text-ink-secondary font-medium hover:text-ink-primary"
    }`;

  const mobileLinkClass = ({ isActive }) =>
    `block px-3 py-2.5 rounded-md text-sm transition-colors ${
      isActive
        ? "bg-surface-subtle text-ink-primary font-semibold"
        : "text-ink-secondary font-medium hover:text-ink-primary hover:bg-surface-subtle"
    }`;

  const wordmark = (
    <span className="font-display font-bold text-[15px] sm:text-base tracking-[0.08em] text-ink-primary whitespace-nowrap">
      GENAC<span className="text-accent"> FIX</span>
    </span>
  );

  return (
    <div className="min-h-screen flex flex-col bg-surface-canvas text-ink-primary">
      <header className="sticky top-0 z-40 bg-surface-canvas/95 backdrop-blur border-b border-surface-border">
        <div className="container-page h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-8 min-w-0">
            <Link to="/" className="flex items-center gap-2.5 shrink-0" aria-label="GENAC Fix home">
              <img
                src={logoImg}
                alt=""
                className="w-8 h-8 rounded-md object-contain bg-surface-card border border-surface-border p-0.5 shrink-0"
              />
              {wordmark}
            </Link>

            <nav className="hidden lg:flex items-center gap-7" aria-label="Main navigation">
              {NAV.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} className={navLinkClass}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <Link
              to="/emergency"
              className="inline-flex items-center gap-1.5 px-3 text-sm font-semibold text-red-700 dark:text-red-400 hover:text-red-800 transition-colors"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              Emergency
            </Link>
            <span aria-hidden="true" className="h-5 w-px bg-surface-border mx-1" />
            <ThemeToggle />
            {user ? (
              <>
                <Link to={roleHomePath(user.role)} className="btn-secondary !py-2 !px-4">
                  My Portal
                </Link>
                <button type="button" onClick={handleLogout} className="btn-subtle !py-2 !px-3" aria-label="Log out">
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="px-3 py-2 text-sm font-semibold text-ink-primary hover:text-brand transition-colors">
                  Log in
                </Link>
                <Link to={bookingPath(user)} className="btn-primary !py-2 !px-4">
                  Book a Service
                </Link>
              </>
            )}
          </div>

          <div className="flex lg:hidden items-center gap-2 shrink-0">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-surface-border text-ink-primary hover:bg-surface-subtle transition-colors"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-surface-border bg-surface-canvas px-4 py-4 space-y-1">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={mobileLinkClass}
              >
                {item.label}
              </NavLink>
            ))}
            <NavLink
              to="/emergency"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 px-3 py-2.5 rounded-md text-sm font-semibold text-red-700 dark:text-red-400 hover:bg-surface-subtle"
            >
              <PhoneCall className="w-4 h-4" />
              Emergency Support
            </NavLink>
            <div className="pt-3 mt-2 border-t border-surface-border grid grid-cols-2 gap-2">
              {user ? (
                <>
                  <Link to={roleHomePath(user.role)} onClick={() => setMobileOpen(false)} className="btn-primary">
                    My Portal
                  </Link>
                  <button type="button" onClick={handleLogout} className="btn-secondary">
                    <LogOut className="w-4 h-4" />
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-secondary">
                    Log in
                  </Link>
                  <Link to={bookingPath(user)} onClick={() => setMobileOpen(false)} className="btn-primary">
                    Book a Service
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Opacity only: a transform here would trap fixed-position dialogs */}
      <main key={pathname} className="flex-1 fade-in">{children || <Outlet />}</main>

      <footer className="bg-brand-navy text-white/70 mt-24 dark:bg-surface-card dark:border-t dark:border-surface-border">
        <div className="container-page py-14 grid grid-cols-2 md:grid-cols-12 gap-10">
          <div className="col-span-2 md:col-span-5 space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <img src={logoImg} alt="" className="w-8 h-8 rounded-md object-contain bg-white p-0.5" />
              <span className="font-display font-bold tracking-[0.08em] text-white">
                GENAC<span className="text-accent"> FIX</span>
              </span>
            </Link>
            <p className="text-sm leading-relaxed max-w-sm">
              AC and generator engineering services in Dhaka — fixed visit fees, written diagnoses,
              and original parts recorded on every invoice.
            </p>
            <p className="flex items-start gap-2 text-xs text-white/60 max-w-sm">
              <ShieldCheck className="w-4 h-4 text-accent shrink-0" />
              No repair begins without your approval of a written quotation.
            </p>
          </div>

          {[
            {
              title: "Services",
              links: [
                { to: "/services?tab=AC", label: "Air Conditioning" },
                { to: "/services?tab=Generator", label: "Power Generators" },
                { to: "/products", label: "Parts Catalog" },
                { to: "/emergency", label: "Emergency Desk" },
              ],
            },
            {
              title: "Company",
              links: [
                { to: "/about", label: "About" },
                { to: "/legal/agreement", label: "Customer Agreement" },
                { to: "/legal/privacy", label: "Privacy Policy" },
              ],
            },
            {
              title: "Account",
              links: user
                ? [{ to: roleHomePath(user.role), label: "My Portal" }]
                : [
                    { to: "/login", label: "Log in" },
                    { to: "/register", label: "Create account" },
                  ],
            },
          ].map((col) => (
            <div key={col.title} className="md:col-span-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-white/45 mb-4">
                {col.title}
              </h3>
              <ul className="space-y-2.5 text-sm">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link to={l.to} className="text-white/80 hover:text-white transition-colors">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-white/10">
          <div className="container-page py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/50">
            <span>© {new Date().getFullYear()} GENAC Fix. All rights reserved.</span>
            <span>Dhaka, Bangladesh</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
