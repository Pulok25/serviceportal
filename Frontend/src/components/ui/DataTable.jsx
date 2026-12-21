export default function DataTable({ children, className = "" }) {
  return (
    <div
      className={`bg-surface-card rounded-lg border border-surface-border overflow-hidden ${className}`}
    >
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}
