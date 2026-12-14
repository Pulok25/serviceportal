/**
 * Card wrapped in a subtle multi-stop pastel gradient border for highlighted forms or callouts.
 */
export default function GradientBorderCard({
  className = "",
  innerClassName = "",
  children,
}) {
  return (
    <div className={`gradient-border-card shadow-float ${className}`}>
      <div
        className={`bg-surface-card rounded-[calc(1.5rem-2px)] p-6 sm:p-8 ${innerClassName}`}
      >
        {children}
      </div>
    </div>
  );
}
