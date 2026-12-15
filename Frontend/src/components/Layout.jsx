import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { Menu, X, PhoneCall, LogOut, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import ThemeToggle from "./ui/ThemeToggle";
import logoImg from "../../Assets/logo.jpg";

function roleHomePath(role) {
  if (role === "technician") return "/tech";
  if (role === "ac_manager" || role === "generator_manager") return "/manager";
  if (role === "owner") return "/owner";
  if (role === "super_admin") return "/admin";
  return "/dashboard";
}

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await logout();
    setMobileOpen(false);
    navigate("/login");
  }

  const navLinkClass = ({ isActive }) =>
    `relative py-1 text-sm font-medium whitespace-nowrap transition-colors ${
      isActive
        ? "text-ink-primary font-semibold after:absolute after:left-0 after:right-0 after:-bottom-1 after:h-[2px] after:bg-ink-primary after:rounded-full"
        : "text-ink-secondary hover:text-ink-primary"
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-surface-canvas text-ink-primary">
      <header className="sticky top-0 z-40 bg-surface-card/95 backdrop-blur border-b border-surface-border">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-[68px] flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-3 lg:gap-5 min-w-0">
            <Link to="/" className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <img
                src={logoImg}
                alt="GenacFix Logo"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-contain bg-surface-card border border-surface-border p-0.5 shrink-0"
              />
              <span className="font-display font-bold text-base sm:text-lg tracking-tight text-ink-primary whitespace-nowrap">
                GENAC <span className="editorial-accent text-lg sm:text-xl">Fix</span>
              </span>
            </Link>

            <span
              aria-hidden="true"
              className="hidden lg:block h-5 w-px bg-surface-border shrink-0"
            />

            <nav className="hidden lg:flex items-center gap-7" aria-label="Main navigation">
              <NavLink to="/" end className={navLinkClass}>
                Home
              </NavLink>
              <NavLink to="/services" className={navLinkClass}>
                Services &amp; Pricing
              </NavLink>
              <NavLink to="/products" className={navLinkClass}>
                Parts Catalog
              </NavLink>
              <NavLink to="/about" className={navLinkClass}>
                About
              </NavLink>
              <NavLink
                to="/emergency"
                className={({ isActive }) =>
                  `relative py-1 inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                    isActive
                      ? "text-red-600 dark:text-red-400 after:absolute after:left-0 after:right-0 after:-bottom-1 after:h-[2px] after:bg-red-600 after:rounded-full"
                      : "text-red-600 dark:text-red-400 hover:text-red-700 dark:text-red-300"
                  }`
                }
              >
                <PhoneCall className="w-3.5 h-3.5 shrink-0" />
                Emergency
              </NavLink>
            </nav>
          </div>

          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            <ThemeToggle />
            {user ? (
              <>
                <Link
                  to={roleHomePath(user.role)}
                  className="btn-pill-soft whitespace-nowrap !py-2 !px-4"
                >
                  Portal ({user.name.split(" ")[0]})
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn-pill-outline whitespace-nowrap !py-2 !px-4"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="btn-pill-outline whitespace-nowrap !py-2 !px-4"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="btn-pill-primary whitespace-nowrap !py-2 !px-5"
                >
                  Book a Service
                </Link>
              </>
            )}
          </div>

          <div className="flex lg:hidden items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle />
            {user ? (
              <Link
                to={roleHomePath(user.role)}
                className="btn-pill-primary whitespace-nowrap shrink-0 !py-1.5 !px-3 sm:!px-3.5 !text-xs"
              >
                Portal
              </Link>
            ) : (
              <Link
                to="/register"
                className="btn-pill-primary whitespace-nowrap shrink-0 !py-1.5 !px-3 sm:!px-3.5 !text-xs"
              >
                Book Service
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="p-2 rounded-full border border-surface-border text-ink-primary hover:bg-surface-muted transition-colors shrink-0"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-surface-border bg-surface-card px-4 py-5 space-y-2">
            <NavLink
              to="/"
              end
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `block px-3.5 py-2.5 rounded-full text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-surface-muted text-ink-primary font-semibold"
                    : "text-ink-secondary hover:text-ink-primary hover:bg-surface-muted/60"
                }`
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/services"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `block px-3.5 py-2.5 rounded-full text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-surface-muted text-ink-primary font-semibold"
                    : "text-ink-secondary hover:text-ink-primary hover:bg-surface-muted/60"
                }`
              }
            >
              Services &amp; Pricing
            </NavLink>
            <NavLink
              to="/products"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `block px-3.5 py-2.5 rounded-full text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-surface-muted text-ink-primary font-semibold"
                    : "text-ink-secondary hover:text-ink-primary hover:bg-surface-muted/60"
                }`
              }
            >
              Parts Catalog
            </NavLink>
            <NavLink
              to="/about"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `block px-3.5 py-2.5 rounded-full text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-surface-muted text-ink-primary font-semibold"
                    : "text-ink-secondary hover:text-ink-primary hover:bg-surface-muted/60"
                }`
              }
            >
              About
            </NavLink>
            <NavLink
              to="/emergency"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2 px-3.5 py-2.5 rounded-full text-sm font-semibold transition-colors ${
                  isActive
                    ? "bg-pastel-rose text-red-700 dark:text-red-300"
                    : "text-red-600 dark:text-red-400 hover:bg-pastel-rose/50"
                }`
              }
            >
              <PhoneCall className="w-4 h-4" />
              Emergency Support
            </NavLink>
            <div className="pt-3 mt-2 border-t border-surface-border flex flex-col gap-2">
              {user ? (
                <>
                  <Link
                    to={roleHomePath(user.role)}
                    onClick={() => setMobileOpen(false)}
                    className="btn-pill-primary w-full"
                  >
                    Go to Portal
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="btn-pill-outline w-full"
                  >
                    <LogOut className="w-4 h-4" />
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="btn-pill-outline w-full"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="btn-pill-primary w-full"
                  >
                    Create Account
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children || <Outlet />}</main>

      <footer className="bg-surface-card border-t border-surface-border mt-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <Link to="/" className="inline-flex items-center gap-2.5 text-ink-primary font-display font-bold text-lg">
              <img
                src={logoImg}
                alt="GenacFix"
                className="w-9 h-9 rounded-xl object-contain bg-surface-card border border-surface-border p-0.5"
              />
              <span>
                GENAC <span className="editorial-accent text-xl">Fix</span>
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-ink-secondary max-w-sm">
              Transparent AC &amp; Generator repair, preventive maintenance, and verified original spare parts across Dhaka.
            </p>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary mb-3">
              Services
            </h3>
            <ul className="space-y-2.5 text-sm text-ink-primary">
              <li>
                <Link to="/services" className="hover:text-ink-secondary transition-colors">
                  AC Installation &amp; Repair
                </Link>
              </li>
              <li>
                <Link to="/services" className="hover:text-ink-secondary transition-colors">
                  Generator Load Testing
                </Link>
              </li>
              <li>
                <Link to="/emergency" className="hover:text-ink-secondary transition-colors">
                  Emergency Technical Desk
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary mb-3">
              Company
            </h3>
            <ul className="space-y-2.5 text-sm text-ink-primary">
              <li>
                <Link to="/about" className="hover:text-ink-secondary transition-colors">
                  About GenacFix
                </Link>
              </li>
              <li>
                <Link to="/legal/agreement" className="hover:text-ink-secondary transition-colors">
                  Customer Agreement
                </Link>
              </li>
              <li>
                <Link to="/legal/privacy" className="hover:text-ink-secondary transition-colors">
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary mb-3">
              Trust &amp; Warranty
            </h3>
            <div className="rounded-2xl bg-surface-muted p-4 flex items-start gap-2.5 text-xs text-ink-secondary leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-ink-primary shrink-0 mt-0.5" />
              <span>Written diagnosis &amp; quotation approval before any repair begins.</span>
            </div>
          </div>
        </div>

        <div className="border-t border-surface-border">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-ink-secondary">
            <span>© {new Date().getFullYear()} GENAC Fix. All rights reserved.</span>
            <span>Dhaka AC &amp; Generator Engineering Portal</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
