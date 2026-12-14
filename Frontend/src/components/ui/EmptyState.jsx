export default function EmptyState({
  icon: Icon,
  title = "Nothing here yet",
  description,
  action,
  className = "",
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center py-10 px-4 rounded-2xl border border-dashed border-surface-border bg-surface-card ${className}`}
    >
      {Icon && (
        <div className="w-11 h-11 rounded-2xl bg-surface-subtle text-ink-secondary flex items-center justify-center mb-3">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <p className="text-sm font-semibold text-ink-primary">{title}</p>
      {description && (
        <p className="text-xs text-ink-secondary mt-1 max-w-sm">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
