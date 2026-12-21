import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Clock, MessageCircle } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { bookingPath } from "../utils/routes";

export default function Emergency() {
  const { user } = useAuth();
  const [info, setInfo] = useState(null);

  useEffect(() => {
    api("/api/public/info")
      .then((res) => setInfo(res.data))
      .catch(() => {});
  }, []);

  const whatsappDigits = (info?.whatsappNumber || "").replace(/\D/g, "");

  const facts = [
    {
      Icon: Clock,
      label: "Emergency hours",
      value: `${info?.emergencyHours?.start || "10:00"} – ${info?.emergencyHours?.end || "18:00"}`,
      note: "Asia/Dhaka. Outside these hours we offer the earliest scheduled slot.",
    },
    {
      Icon: AlertTriangle,
      label: "Emergency visit fee",
      value: `৳${(info?.emergencyVisitFee ?? 1000).toLocaleString()}`,
      note: "Deducted from your final bill once you accept the repair quotation.",
    },
  ];

  return (
    <div className="container-page section-y">
      <div className="max-w-3xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-red-700 dark:text-red-400 mb-3">
          Emergency technical support
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-ink-primary">
          Urgent AC or generator breakdown in Dhaka?
        </h1>
        <p className="mt-3 text-sm sm:text-base text-ink-secondary leading-relaxed">
          Emergency bookings are accepted during official emergency hours, subject to qualified
          technician availability. If no qualified technician is available, we tell you immediately
          instead of promising an unrealistic response time.
        </p>
      </div>

      <dl className="mt-10 grid sm:grid-cols-2 gap-6 max-w-3xl">
        {facts.map(({ Icon, label, value, note }) => (
          <div key={label} className="bg-surface-card border border-surface-border rounded-lg p-5 sm:p-6">
            <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              <Icon className="w-4 h-4 text-red-700 dark:text-red-400" />
              {label}
            </dt>
            <dd className="mt-3 font-display text-2xl font-semibold text-ink-primary tabular-nums">{value}</dd>
            <dd className="mt-2 text-sm text-ink-secondary">{note}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 flex flex-col sm:flex-row gap-3">
        <Link
          to={bookingPath(user)}
          className="btn-primary !bg-red-700 hover:!bg-red-800"
        >
          Submit Emergency Booking
        </Link>
        {whatsappDigits && (
          <a
            href={`https://wa.me/${whatsappDigits}`}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp Emergency Desk
          </a>
        )}
      </div>
    </div>
  );
}
