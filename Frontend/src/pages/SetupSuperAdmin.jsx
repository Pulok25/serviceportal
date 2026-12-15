import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api/client";

export default function SetupSuperAdmin() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [initialized, setInitialized] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    setupKey: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api("/api/admin/setup-status")
      .then((res) => setInitialized(Boolean(res.initialized)))
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await api("/api/admin/setup-super-admin", {
        method: "POST",
        body: {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          setupKey: form.setupKey,
          ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
        },
      });
      navigate("/login", { replace: true });
    } catch (err) {
      const detailText = Array.isArray(err.details)
        ? err.details.map((d) => `${d.path || "field"}: ${d.message}`).join(" · ")
        : "";
      setError(detailText || err.message || "Could not create Super Admin");
    } finally {
      setSubmitting(false);
    }
  }

  if (checking) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-surface-card rounded-2xl border border-surface-border p-8 text-sm text-ink-muted">
          Checking setup status...
        </div>
      </div>
    );
  }

  if (initialized) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-surface-card rounded-2xl border border-surface-border p-6 sm:p-8 shadow-sm space-y-4">
          <h1 className="text-xl font-extrabold text-ink-primary">Super Admin Already Configured</h1>
          <p className="text-sm text-ink-secondary">
            The one-time Super Admin setup has already been completed. Please sign in to continue.
          </p>
          <Link
            to="/login"
            className="inline-block px-5 py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover"
          >
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-surface-card rounded-2xl border border-surface-border p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold text-ink-primary">First-Time Super Admin Setup</h1>
          <p className="text-sm text-ink-secondary">
            Create the initial Super Admin account. This page locks automatically once created.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs sm:text-sm text-red-700 dark:text-red-300"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="setup-name" className="block text-sm font-medium text-ink-secondary">
              Full Name
            </label>
            <input
              id="setup-name"
              type="text"
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:border-brand focus:outline-none"
              placeholder="Super Admin"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="setup-email" className="block text-sm font-medium text-ink-secondary">
              Email address
            </label>
            <input
              id="setup-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:border-brand focus:outline-none"
              placeholder="admin@genacfix.com"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="setup-phone" className="block text-sm font-medium text-ink-secondary">
              Phone (optional)
            </label>
            <input
              id="setup-phone"
              type="text"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:border-brand focus:outline-none"
              placeholder="01700000000"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="setup-password" className="block text-sm font-medium text-ink-secondary">
              Password (min 8 chars)
            </label>
            <input
              id="setup-password"
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:border-brand focus:outline-none"
              placeholder="••••••••"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="setup-key" className="block text-sm font-medium text-ink-secondary">
              Setup Key
            </label>
            <input
              id="setup-key"
              type="password"
              required
              autoComplete="off"
              value={form.setupKey}
              onChange={(e) => setForm((p) => ({ ...p, setupKey: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:border-brand focus:outline-none"
              placeholder="Enter one-time setup key"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover disabled:opacity-60 transition-colors"
          >
            {submitting ? "Creating Super Admin..." : "Create Super Admin"}
          </button>
        </form>

        <p className="text-xs text-center text-ink-secondary">
          Already set up?{" "}
          <Link to="/login" className="text-brand font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
