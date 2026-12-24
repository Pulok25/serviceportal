import { statusLabel } from "../config/labels";

const STATUS_STYLES = {
  Submitted:
    "bg-surface-subtle text-ink-secondary border-surface-border dark:bg-surface-subtle dark:text-ink-secondary dark:border-surface-border",
  "Under Review":
    "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/70",
  Approved:
    "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70",
  Assigned:
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70",
  Inspecting:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70",
  "Inspection Report Submitted":
    "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/70",
  "Quote Sent":
    "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800/70",
  "In Progress":
    "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800/70",
  "Waiting for Parts":
    "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/70",
  Reviewed:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
  Pending:
    "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/70",
  Completed:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
  Closed:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
  Rejected:
    "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/70",
  "Quote Declined":
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70",
  Cancelled:
    "bg-surface-subtle text-ink-muted border-surface-border dark:bg-surface-subtle dark:text-ink-muted dark:border-surface-border",
};

export default function StatusBadge({ status, size = "md" }) {
  const cls =
    STATUS_STYLES[status] ||
    "bg-surface-subtle text-ink-secondary border-surface-border dark:bg-surface-subtle dark:text-ink-secondary dark:border-surface-border";
  const sizeCls =
    size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-0.5 text-xs";
  return (
    <span
      className={`inline-flex items-center rounded font-medium border whitespace-nowrap ${sizeCls} ${cls}`}
    >
      {statusLabel(status)}
    </span>
  );
}
