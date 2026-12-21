import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { AlertBanner } from "../components/ui";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setConfirmation("");
    setSubmitting(true);
    try {
      const res = await api("/api/auth/forgot-password", {
        method: "POST",
        body: { email: email.trim() },
      });
      setConfirmation(
        res.message || "If an account with that email exists, a password reset link has been sent."
      );
    } catch (err) {
      setError(err.message || "Unable to process password reset request");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16 sm:py-20">
      <div className="saas-card p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-display font-semibold text-ink-primary">Forgot password</h1>
          <p className="text-sm text-ink-secondary">
            Enter your registered email address and we will send you a password reset link.
          </p>
        </div>

        {error && <AlertBanner tone="error">{error}</AlertBanner>}

        {confirmation && (
          <AlertBanner tone="success">
            <p className="font-semibold">Check your inbox</p>
            <p>{confirmation}</p>
          </AlertBanner>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="forgot-email" className="block text-sm font-medium text-ink-primary">
              Email address
            </label>
            <input
              id="forgot-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field"
              placeholder="you@example.com"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full"
          >
            {submitting ? "Sending reset link..." : "Send reset link"}
          </button>
        </form>

        <p className="text-xs text-center text-ink-secondary">
          Remember your password?{" "}
          <Link to="/login" className="text-brand dark:text-blue-400 font-semibold hover:underline">
            Back to Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
