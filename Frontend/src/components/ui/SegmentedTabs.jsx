/**
 * Pill-shaped segmented tab switcher for toggling between two or more modes.
 */
export default function SegmentedTabs({
  options,
  value,
  onChange,
  ariaLabel = "View switcher",
  className = "",
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center p-1 rounded-full bg-surface-subtle border border-surface-border ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center gap-2 px-5 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
              active
                ? "bg-ink-primary text-surface-canvas shadow-sm"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            {Icon && <Icon className="w-4 h-4 shrink-0" />}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
