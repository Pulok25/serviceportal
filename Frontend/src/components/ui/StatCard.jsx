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
    success: "bg-pastel-mint text-emerald-700 dark:text-emerald-300",
    warning: "bg-pastel-amber text-amber-800 dark:text-amber-300",
    danger: "bg-pastel-rose text-rose-700 dark:text-rose-300",
  }[tone] || "bg-surface-subtle text-ink-secondary";

  return (
    <div
      className={`bg-surface-card rounded-lg border border-surface-border p-4 sm:p-5 flex items-start justify-between gap-2 sm:gap-3 ${className}`}
    >
      <div className="min-w-0">
        <p className="text-[11px] sm:text-xs font-medium text-ink-secondary leading-tight sm:truncate">{label}</p>
        <p className={`text-lg sm:text-2xl font-display font-semibold tabular-nums mt-1 sm:mt-1.5 ${valueTone}`}>
          {value}
        </p>
        {subtext && (
          <p className="text-[10px] sm:text-xs text-ink-muted mt-1 leading-tight sm:truncate">{subtext}</p>
        )}
      </div>
      {Icon && (
        <div
          className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 ${iconTone}`}
        >
          <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>
      )}
    </div>
  );
}
