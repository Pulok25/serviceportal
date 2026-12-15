import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    password: "",
    acceptAgreement: false,
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setFieldErrors({});
    setGeneralError("");

    if (!form.acceptAgreement) {
      setFieldErrors({
        acceptAgreement: "You must accept the Customer Agreement and Privacy Policy",
      });
      return;
    }

    setSubmitting(true);
    try {
      await register(form);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      if (Array.isArray(err.details) && err.details.length > 0) {
        const mapped = {};
        for (const d of err.details) {
          mapped[d.path] = d.message;
        }
        setFieldErrors(mapped);
      } else {
        setGeneralError(err.message || "Registration failed");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <div className="bg-surface-card rounded-2xl border border-surface-border p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold text-ink-primary">Create Customer Account</h1>
          <p className="text-sm text-ink-secondary">
            Register your ACs and generators to book scheduled or emergency services.
          </p>
        </div>

        {generalError && (
          <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs sm:text-sm text-red-700 dark:text-red-300">
            {generalError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="reg-name" className="block text-sm font-medium text-ink-secondary">
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:border-brand focus:outline-none"
            />
            {fieldErrors.name && <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="reg-email" className="block text-sm font-medium text-ink-secondary">
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:border-brand focus:outline-none"
              />
              {fieldErrors.email && <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.email}</p>}
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-phone" className="block text-sm font-medium text-ink-secondary">
                Mobile Number
              </label>
              <input
                id="reg-phone"
                type="tel"
                required
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:border-brand focus:outline-none"
                placeholder="01XXXXXXXXX"
              />
              {fieldErrors.phone && <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.phone}</p>}
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-address" className="block text-sm font-medium text-ink-secondary">
              Primary Service Address (Dhaka)
            </label>
            <input
              id="reg-address"
              type="text"
              required
              value={form.address}
              onChange={(e) => updateField("address", e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:border-brand focus:outline-none"
              placeholder="House, Road, Block, Area"
            />
            {fieldErrors.address && <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.address}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-password" className="block text-sm font-medium text-ink-secondary">
              Password (min 8 characters)
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => updateField("password", e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:border-brand focus:outline-none"
            />
            {fieldErrors.password && <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.password}</p>}
          </div>

          <div className="pt-1 space-y-1">
            <label className="flex items-start gap-2.5 text-xs text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={form.acceptAgreement}
                onChange={(e) => updateField("acceptAgreement", e.target.checked)}
                className="mt-0.5 rounded border-surface-border text-brand focus:ring-brand"
              />
              <span>
                I accept the{" "}
                <Link to="/legal/agreement" className="text-brand underline">
                  GenacFix Customer Service Agreement
                </Link>{" "}
                and{" "}
                <Link to="/legal/privacy" className="text-brand underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            {fieldErrors.acceptAgreement && (
              <p className="text-xs text-red-600 dark:text-red-400">{fieldErrors.acceptAgreement}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover disabled:opacity-60 transition-colors"
          >
            {submitting ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <p className="text-xs text-center text-ink-secondary">
          Already registered?{" "}
          <Link to="/login" className="text-brand font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
