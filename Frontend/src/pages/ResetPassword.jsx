import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { api } from "../api/client";

function getPasswordChecks(password) {
  return {
    minLength: password.length >= 8,
    hasUpperLower: /[a-z]/.test(password) && /[A-Z]/.test(password),
    hasNumberOrSymbol: /[\d\W_]/.test(password),
  };
}

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = (searchParams.get("token") || "").trim();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const checks = useMemo(() => getPasswordChecks(password), [password]);
  const isStrongEnough = checks.minLength && checks.hasUpperLower && checks.hasNumberOrSymbol;
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => {
      navigate("/login", { replace: true });
    }, 2000);
    return () => clearTimeout(timer);
  }, [success, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!token) {
      setError("Missing or invalid password reset link. Please request a new one.");
      return;
    }
    if (!isStrongEnough) {
      setError("Password must be at least 8 characters and include uppercase, lowercase, and a number or symbol.");
      return;
    }
    if (!passwordsMatch) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api("/api/auth/reset-password", {
        method: "POST",
        body: { token, password, confirmPassword },
      });
      setSuccess(res.message || "Password has been reset successfully. Redirecting to sign in...");
    } catch (err) {
      const detailText = Array.isArray(err.details)
        ? err.details.map((d) => `${d.path || "field"}: ${d.message}`).join(" · ")
        : "";
      setError(detailText || err.message || "Unable to reset password");
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-surface-card rounded-2xl border border-surface-border p-6 sm:p-8 shadow-sm space-y-4">
          <h1 className="text-xl font-extrabold text-ink-primary">Invalid reset link</h1>
          <p className="text-sm text-ink-secondary">
            This password reset link is missing a token or is malformed. Please request a new reset link.
          </p>
          <Link
            to="/forgot-password"
            className="inline-block px-5 py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover"
          >
            Request New Link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-surface-card rounded-2xl border border-surface-border p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold text-ink-primary">Set a new password</h1>
          <p className="text-sm text-ink-secondary">
            Choose a strong password for your GenacFix account.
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

        {success && (
          <div
            role="status"
            className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200"
          >
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="reset-password" className="block text-sm font-medium text-ink-secondary">
              New Password
            </label>
            <div className="relative">
              <input
                id="reset-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={Boolean(success)}
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-surface-border text-sm focus:border-brand focus:outline-none"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-secondary"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <ul className="text-xs space-y-1 pt-1 text-ink-secondary">
              <li className={checks.minLength ? "text-emerald-700 dark:text-emerald-300 font-medium" : ""}>
                {checks.minLength ? "✓" : "•"} At least 8 characters
              </li>
              <li className={checks.hasUpperLower ? "text-emerald-700 dark:text-emerald-300 font-medium" : ""}>
                {checks.hasUpperLower ? "✓" : "•"} Uppercase and lowercase letters
              </li>
              <li className={checks.hasNumberOrSymbol ? "text-emerald-700 dark:text-emerald-300 font-medium" : ""}>
                {checks.hasNumberOrSymbol ? "✓" : "•"} At least one number or symbol
              </li>
            </ul>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reset-confirm-password" className="block text-sm font-medium text-ink-secondary">
              Confirm New Password
            </label>
            <div className="relative">
              <input
                id="reset-confirm-password"
                type={showConfirm ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={Boolean(success)}
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-surface-border text-sm focus:border-brand focus:outline-none"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-secondary"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {confirmPassword.length > 0 && !passwordsMatch && (
              <p className="text-xs text-red-600 dark:text-red-400">Passwords do not match.</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || Boolean(success)}
            className="w-full py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover disabled:opacity-60 transition-colors"
          >
            {submitting ? "Updating password..." : "Reset password"}
          </button>
        </form>

        <p className="text-xs text-center text-ink-secondary">
          <Link to="/login" className="text-brand font-semibold hover:underline">
            Back to Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
