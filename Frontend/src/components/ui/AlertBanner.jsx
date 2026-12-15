import { AlertCircle, CheckCircle2, Info, AlertTriangle } from "lucide-react";

const TONE_MAP = {
  error: {
    cls: "bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-300",
    icon: AlertCircle,
  },
  success: {
    cls: "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900/70 text-emerald-700 dark:text-emerald-300",
    icon: CheckCircle2,
  },
  warning: {
    cls: "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900/70 text-amber-800 dark:text-amber-300",
    icon: AlertTriangle,
  },
  info: {
    cls: "bg-brand-soft border-brand/20 text-brand dark:text-blue-300",
    icon: Info,
  },
};

export default function AlertBanner({ tone = "info", children, className = "" }) {
  const { cls, icon: Icon } = TONE_MAP[tone] || TONE_MAP.info;
  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 p-3.5 rounded-xl border text-sm ${cls} ${className}`}
    >
      <Icon className="w-4 h-4 shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
