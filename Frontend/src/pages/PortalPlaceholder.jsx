import { useAuth } from "../context/AuthContext";

export default function PortalPlaceholder({ title, subtitle }) {
  const { user } = useAuth();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="bg-surface-card rounded-2xl border border-surface-border p-6 sm:p-8 shadow-sm space-y-3">
        <span className="inline-flex px-2.5 py-1 rounded-lg bg-brand-soft text-ink-primary font-mono text-xs font-semibold">
          Role: {user?.role}
          {user?.categoryScope ? ` (${user.categoryScope})` : ""}
        </span>
        <h1 className="text-2xl font-extrabold text-ink-primary">{title}</h1>
        <p className="text-sm text-ink-secondary">{subtitle}</p>
        <div className="pt-2 text-xs text-ink-muted">
          Milestone 0 authentication, session isolation, and role-based routing are active. Milestone 1 will populate the full operational modules here.
        </div>
      </div>
    </div>
  );
}
