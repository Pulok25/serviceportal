export default function LoadingState({ label = "Loading...", className = "" }) {
  return (
    <div
      className={`flex items-center justify-center gap-2.5 py-10 text-sm text-ink-secondary ${className}`}
    >
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      <span>{label}</span>
    </div>
  );
}
