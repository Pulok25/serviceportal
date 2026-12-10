const VARIANT_CLASSES = {
  neutral: "bg-surface-subtle border border-transparent",
  lavender: "bg-pastel-lavender border border-transparent",
  mint: "bg-pastel-mint border border-transparent",
  rose: "bg-pastel-rose border border-transparent",
  white: "bg-white border border-surface-border",
};

/**
 * Rounded Bento container matching the reference pastel and neutral card system.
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
      className={`rounded-3xl p-6 sm:p-8 ${surfaceClass} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
