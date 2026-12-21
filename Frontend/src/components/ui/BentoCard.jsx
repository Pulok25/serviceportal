// All variants resolve to the same neutral surface so dashboard cards share one template.
// The variant prop is kept for API compatibility with existing callers.
const VARIANT_CLASSES = {
  neutral: "bg-surface-card border border-surface-border",
  white: "bg-surface-card border border-surface-border",
};

export default function BentoCard({
  variant = "white",
  className = "",
  children,
  ...props
}) {
  const surfaceClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.white;
  return (
    <div className={`rounded-lg p-5 sm:p-6 ${surfaceClass} ${className}`} {...props}>
      {children}
    </div>
  );
}
