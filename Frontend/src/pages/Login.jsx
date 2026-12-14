import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { AlertBanner } from "../components/ui";

function roleHome(role) {
  if (role === "technician") return "/tech";
  if (role === "ac_manager" || role === "generator_manager") return "/manager";
  if (role === "owner") return "/owner";
  if (role === "super_admin") return "/admin";
  return "/dashboard";
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);

  useEffect(() => {
    api("/api/admin/setup-status")
      .then((res) => {
        if (res.initialized === false) setNeedsSetup(true);
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await login({ email, password });
      navigate(roleHome(user.role), { replace: true });
    } catch (err) {
      setError(err.message || "Unable to sign in");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="saas-card p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-display font-extrabold text-ink-primary">Welcome back</h1>
          <p className="text-sm text-ink-secondary">Sign in to your GenacFix account.</p>
        </div>

        {needsSetup && (
          <AlertBanner tone="warning">
            <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
              <span>No Super Admin yet.</span>
              <Link to="/setup" className="font-semibold text-brand dark:text-blue-400 hover:underline shrink-0">
                First-time Setup →
              </Link>
            </div>
          </AlertBanner>
        )}

        {error && <AlertBanner tone="error">{error}</AlertBanner>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-sm font-medium text-ink-primary">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field"
              placeholder="you@example.com"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-sm font-medium text-ink-primary">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-brand dark:text-blue-400 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-brand w-full"
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="text-xs text-center text-ink-secondary">
          New customer?{" "}
          <Link to="/register" className="text-brand dark:text-blue-400 font-semibold hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
