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
        <h1 className="text-3xl font-extrabold text-ink-primary">
          Select Your Machinery Category
        </h1>
        <p className="text-sm text-ink-secondary">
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
              ? "bg-surface-card border-brand ring-2 ring-brand/15 shadow-sm"
              : "bg-surface-card/70 border-surface-border hover:bg-surface-card"
          }`}
        >
          <span className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-300 flex items-center justify-center">
            <Snowflake className="w-5 h-5" />
          </span>
          <div>
            <p className="font-bold text-ink-primary text-sm">Air Conditioner (AC)</p>
            <p className="text-xs text-ink-muted">Split, Inverter, Cassette &amp; VRF</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => switchTab("Generator")}
          className={`flex items-center gap-3 p-4 rounded-2xl border text-left transition-all ${
            activeTab === "Generator"
              ? "bg-surface-card border-brand ring-2 ring-brand/15 shadow-sm"
              : "bg-surface-card/70 border-surface-border hover:bg-surface-card"
          }`}
        >
          <span className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Zap className="w-5 h-5" />
          </span>
          <div>
            <p className="font-bold text-ink-primary text-sm">Power Generator</p>
            <p className="text-xs text-ink-muted">Diesel, Gas &amp; ATS Systems</p>
          </div>
        </button>
      </div>

      {/* Pricing Table */}
      <div className="bg-surface-card rounded-2xl border border-surface-border shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-surface-border flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-bold text-ink-primary">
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
          <div className="p-8 text-sm text-ink-muted">Loading service catalog...</div>
        ) : (
          <div className="divide-y divide-surface-border">
            {rows.map((item) => (
              <div
                key={item.service}
                className="px-6 py-4 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 items-center"
              >
                <div className="md:col-span-4 font-semibold text-sm text-ink-primary">
                  {item.service}
                </div>
                <div className="md:col-span-5 text-xs sm:text-sm text-ink-secondary">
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
      <div className="bg-brand-soft border border-blue-200 dark:border-blue-900/60 rounded-2xl p-5 flex items-start gap-3">
        <Info className="w-5 h-5 text-brand shrink-0 mt-0.5" />
        <div className="text-sm text-ink-primary space-y-1">
          <p className="font-semibold">
            Advance Visit Fee: ৳{info?.scheduledVisitFee ?? 500} (Scheduled) / ৳
            {info?.emergencyVisitFee ?? 1000} (Emergency)
          </p>
          <p className="text-xs text-ink-secondary">
            The visit fee is deducted from your final bill if you accept the quotation, and is non-refundable if you decline.
          </p>
        </div>
      </div>
    </div>
  );
}
