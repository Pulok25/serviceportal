export default function DataTable({ children, className = "" }) {
  return (
    <div
      className={`bg-surface-card rounded-2xl border border-surface-border shadow-card overflow-hidden ${className}`}
    >
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}
