import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Snowflake, Zap, Info } from "lucide-react";
import { api } from "../api/client";

export default function Services() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") === "Generator" ? "Generator" : "AC";
  const [activeTab, setActiveTab] = useState(initialTab);
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api("/api/public/info")
      .then((res) => setInfo(res.data))
      .catch(() => setInfo(null))
      .finally(() => setLoading(false));
  }, []);

  function switchTab(tab) {
    setActiveTab(tab);
    setSearchParams({ tab });
  }

  const rows = info?.indicativePricing?.[activeTab] || [];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-2 max-w-2xl">
        <span className="text-xs font-semibold uppercase tracking-wider text-brand">
          Services &amp; Indicative Pricing
        </span>
        <h1 className="text-3xl font-extrabold text-brand-navy">
          Select Your Machinery Category
        </h1>
        <p className="text-sm text-slate-600">
          All prices below are indicative ranges in BDT. Final charges are confirmed in your written quotation after on-site diagnosis.
        </p>
      </div>

      {/* Category Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
        <button
          type="button"
          onClick={() => switchTab("AC")}
          className={`flex items-center gap-3 p-4 rounded-2xl border text-left transition-all ${
            activeTab === "AC"
              ? "bg-white border-brand ring-2 ring-brand/15 shadow-sm"
              : "bg-white/70 border-surface-border hover:bg-white"
          }`}
        >
          <span className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <Snowflake className="w-5 h-5" />
          </span>
          <div>
            <p className="font-bold text-brand-navy text-sm">Air Conditioner (AC)</p>
            <p className="text-xs text-slate-500">Split, Inverter, Cassette &amp; VRF</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => switchTab("Generator")}
          className={`flex items-center gap-3 p-4 rounded-2xl border text-left transition-all ${
            activeTab === "Generator"
              ? "bg-white border-brand ring-2 ring-brand/15 shadow-sm"
              : "bg-white/70 border-surface-border hover:bg-white"
          }`}
        >
          <span className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Zap className="w-5 h-5" />
          </span>
          <div>
            <p className="font-bold text-brand-navy text-sm">Power Generator</p>
            <p className="text-xs text-slate-500">Diesel, Gas &amp; ATS Systems</p>
          </div>
        </button>
      </div>

      {/* Pricing Table */}
      <div className="bg-white rounded-2xl border border-surface-border shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-surface-border flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-bold text-brand-navy">
            {activeTab === "AC" ? "Air Conditioner" : "Power Generator"} Engineering Services
          </h2>
          <Link
            to="/register"
            className="px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover"
          >
            Book {activeTab} Service
          </Link>
        </div>

        {loading ? (
          <div className="p-8 text-sm text-slate-500">Loading service catalog...</div>
        ) : (
          <div className="divide-y divide-surface-border">
            {rows.map((item) => (
              <div
                key={item.service}
                className="px-6 py-4 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 items-center"
              >
                <div className="md:col-span-4 font-semibold text-sm text-brand-navy">
                  {item.service}
                </div>
                <div className="md:col-span-5 text-xs sm:text-sm text-slate-600">
                  {item.details}
                </div>
                <div className="md:col-span-3 md:text-right font-mono text-sm font-semibold text-brand">
                  ৳ {item.approxPriceBdt}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Visit Fee Notice */}
      <div className="bg-brand-soft border border-blue-200 rounded-2xl p-5 flex items-start gap-3">
        <Info className="w-5 h-5 text-brand shrink-0 mt-0.5" />
        <div className="text-sm text-brand-navy space-y-1">
          <p className="font-semibold">
            Advance Visit Fee: ৳{info?.scheduledVisitFee ?? 500} (Scheduled) / ৳
            {info?.emergencyVisitFee ?? 1000} (Emergency)
          </p>
          <p className="text-xs text-slate-600">
            The visit fee is deducted from your final bill if you accept the quotation, and is non-refundable if you decline.
          </p>
        </div>
      </div>
    </div>
  );
}
