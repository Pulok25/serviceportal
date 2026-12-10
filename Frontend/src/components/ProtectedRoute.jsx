import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useState } from "react";
import { Link } from "react-router-dom";

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading, acceptAgreement } = useAuth();
  const [accepting, setAccepting] = useState(false);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-sm text-slate-500">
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
      <div className="max-w-lg mx-auto my-12 p-6 bg-white rounded-2xl border border-surface-border shadow-sm space-y-4">
        <h2 className="text-xl font-bold text-brand-navy">
          Updated Customer Agreement &amp; Privacy Policy
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          GenacFix has published an updated Customer Service Agreement and Privacy Policy.
          Please review and accept the updated terms before continuing.
        </p>
        <div className="flex gap-4 text-sm">
          <Link to="/legal/agreement" className="text-brand underline">
            Read Customer Agreement
          </Link>
          <Link to="/legal/privacy" className="text-brand underline">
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
          className="w-full py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover disabled:opacity-60"
        >
          {accepting ? "Saving..." : "I Accept the Updated Agreement & Privacy Policy"}
        </button>
      </div>
    );
  }

  return children;
}
