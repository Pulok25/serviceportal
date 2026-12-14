import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useState } from "react";
import { Link } from "react-router-dom";

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading, acceptAgreement } = useAuth();
  const [accepting, setAccepting] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-app flex items-center justify-center text-sm text-ink-secondary">
        Loading session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  // FR-75: Require re-acceptance when Super Admin publishes a new Agreement version
  if (user.requiresAgreementReacceptance) {
    return (
      <div className="min-h-screen bg-surface-app flex items-center justify-center p-4">
        <div className="max-w-lg w-full p-6 sm:p-8 bg-surface-card rounded-2xl border border-surface-border shadow-card space-y-4">
          <h2 className="text-xl font-display font-bold text-ink-primary">
            Updated Customer Agreement &amp; Privacy Policy
          </h2>
          <p className="text-sm text-ink-secondary leading-relaxed">
            GenacFix has published an updated Customer Service Agreement and Privacy Policy.
            Please review and accept the updated terms before continuing.
          </p>
          <div className="flex gap-4 text-sm">
            <Link to="/legal/agreement" className="text-brand dark:text-blue-400 underline">
              Read Customer Agreement
            </Link>
            <Link to="/legal/privacy" className="text-brand dark:text-blue-400 underline">
              Read Privacy Policy
            </Link>
          </div>
          <button
            type="button"
            disabled={accepting}
            onClick={async () => {
              setAccepting(true);
              try {
                await acceptAgreement();
              } finally {
                setAccepting(false);
              }
            }}
            className="btn-brand w-full"
          >
            {accepting ? "Saving..." : "I Accept the Updated Agreement & Privacy Policy"}
          </button>
        </div>
      </div>
    );
  }

  return children;
}
