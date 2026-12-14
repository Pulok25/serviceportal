const VARIANT_CLASSES = {
  neutral: "bg-surface-subtle border border-surface-border/70",
  lavender: "bg-pastel-lavender border border-surface-border/70",
  mint: "bg-pastel-mint border border-surface-border/70",
  rose: "bg-pastel-rose border border-surface-border/70",
  amber: "bg-pastel-amber border border-surface-border/70",
  white: "bg-surface-card border border-surface-border",
};

/**
 * Rounded Bento container matching the pastel and neutral card system.
 */
export default function BentoCard({
  variant = "white",
  className = "",
  children,
  ...props
}) {
  const surfaceClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.white;
  return (
    <div
      className={`rounded-2xl p-5 sm:p-6 shadow-card ${surfaceClass} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
