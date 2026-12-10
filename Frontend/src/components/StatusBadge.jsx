const STATUS_STYLES = {
  Submitted: "bg-slate-100 text-slate-700 border-slate-200",
  "Under Review": "bg-sky-50 text-sky-700 border-sky-200",
  Approved: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Assigned: "bg-blue-50 text-blue-700 border-blue-200",
  Inspecting: "bg-amber-50 text-amber-700 border-amber-200",
  "Quote Sent": "bg-purple-50 text-purple-700 border-purple-200",
  "In Progress": "bg-cyan-50 text-cyan-700 border-cyan-200",
  Pending: "bg-orange-50 text-orange-700 border-orange-200",
  Completed: "bg-teal-50 text-teal-700 border-teal-200",
  Closed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Rejected: "bg-red-50 text-red-700 border-red-200",
  "Quote Declined": "bg-rose-50 text-rose-700 border-rose-200",
  Cancelled: "bg-slate-100 text-slate-500 border-slate-200",
};

export default function StatusBadge({ status }) {
  const cls =
    STATUS_STYLES[status] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}
    >
      {status}
    </span>
  );
}
