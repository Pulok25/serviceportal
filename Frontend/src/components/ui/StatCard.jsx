export default function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  tone = "default",
  className = "",
}) {
  const valueTone = {
    default: "text-ink-primary",
    brand: "text-brand dark:text-blue-400",
    success: "text-emerald-600 dark:text-emerald-400",
    warning: "text-amber-600 dark:text-amber-400",
    danger: "text-rose-600 dark:text-rose-400",
  }[tone] || "text-ink-primary";

  const iconTone = {
    default: "bg-surface-subtle text-ink-secondary",
    brand: "bg-brand-soft text-brand dark:text-blue-400",
    success: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400",
    warning: "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400",
    danger: "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400",
  }[tone] || "bg-surface-subtle text-ink-secondary";

  return (
    <div
      className={`bg-surface-card rounded-2xl border border-surface-border p-4 sm:p-5 shadow-card flex items-start justify-between gap-3 ${className}`}
    >
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink-secondary truncate">{label}</p>
        <p className={`text-xl sm:text-2xl font-display font-bold mt-1.5 ${valueTone}`}>
          {value}
        </p>
        {subtext && (
          <p className="text-xs text-ink-muted mt-1 truncate">{subtext}</p>
        )}
      </div>
      {Icon && (
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconTone}`}
        >
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}
