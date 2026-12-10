import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Clock, MessageCircle } from "lucide-react";
import { api } from "../api/client";

export default function Emergency() {
  const [info, setInfo] = useState(null);

  useEffect(() => {
    api("/api/public/info")
      .then((res) => setInfo(res.data))
      .catch(() => {});
  }, []);

  const whatsappDigits = (info?.whatsappNumber || "").replace(/\D/g, "");

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="bg-red-50 border border-red-200 rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-100 text-red-700 text-xs font-bold">
          <AlertTriangle className="w-3.5 h-3.5" />
          Emergency Technical Support
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-navy">
          Urgent AC or Generator Breakdown in Dhaka?
        </h1>
        <p className="text-sm text-slate-700 leading-relaxed">
          Emergency bookings are accepted during official emergency service hours, subject to qualified technician availability. If no qualified technician is available, we tell you immediately instead of promising an unrealistic response time.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="bg-white rounded-xl border border-red-100 p-4 flex items-start gap-3">
            <Clock className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Emergency Hours</p>
              <p className="font-mono text-sm font-bold text-brand-navy mt-0.5">
                {info?.emergencyHours?.start || "10:00"} – {info?.emergencyHours?.end || "18:00"} (Asia/Dhaka)
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Outside these hours, we offer the earliest scheduled slot.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-red-100 p-4 space-y-1">
            <p className="text-xs font-semibold uppercase text-slate-500">Emergency Visit Fee</p>
            <p className="font-mono text-lg font-bold text-brand-navy">
              ৳ {info?.emergencyVisitFee ?? 1000} BDT
            </p>
            <p className="text-xs text-slate-500">
              Deducted from your final bill once you accept the repair quotation.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            to="/register"
            className="px-5 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors"
          >
            Submit Emergency Booking
          </Link>
          {whatsappDigits ? (
            <a
              href={`https://wa.me/${whatsappDigits}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp Emergency Desk
            </a>
          ) : (
            <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-surface-border text-xs text-slate-500">
              <MessageCircle className="w-4 h-4" />
              WhatsApp number configurable in Super Admin Settings
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
