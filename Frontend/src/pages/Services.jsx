import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Cable,
  Droplets,
  Gauge,
  Info,
  Snowflake,
  Wrench,
  Zap,
} from "lucide-react";
import { api } from "../api/client";
import generatorLoadTestImg from "../../Assets/generator-load-test.jpg";
import generatorRepairImg from "../../Assets/generator-repair-overhaul.jpg";
import generatorRoutineImg from "../../Assets/generator-routine-servicing.jpg";
import generatorInstallationImg from "../../Assets/generator-installation-ats.jpg";

const GENERATOR_SERVICES = [
  {
    title: "Generator Load Test",
    description:
      "Verify rated capacity and operating stability with a controlled load-bank test.",
    image: generatorLoadTestImg,
    imageAlt: "Engineer overseeing an industrial generator load test",
    Icon: Gauge,
  },
  {
    title: "Repair & Overhaul",
    description:
      "Diagnose and overhaul alternators, AVR, fuel injectors, starters and control panels.",
    image: generatorRepairImg,
    imageAlt: "Technician repairing an industrial generator",
    Icon: Wrench,
  },
  {
    title: "Routine Servicing & Lube Oil",
    description:
      "Maintain dependable performance with oil and filter changes, coolant checks and inspections.",
    image: generatorRoutineImg,
    imageAlt: "Fresh lubricant being poured during generator servicing",
    Icon: Droplets,
  },
  {
    title: "Installation & ATS Setup",
    description:
      "Professional generator placement, exhaust, earthing and automatic transfer switch setup.",
    image: generatorInstallationImg,
    imageAlt: "Technician installing and configuring an industrial generator",
    Icon: Cable,
  },
];

function GeneratorServiceCard({ service }) {
  const { title, description, image, imageAlt, Icon } = service;

  return (
    <article className="group relative isolate flex min-h-[480px] flex-col overflow-hidden rounded-[22px] border border-surface-border bg-surface-card shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-brand/25 hover:shadow-xl motion-reduce:transition-none md:min-h-[340px]">
      <div className="relative z-10 flex min-h-[288px] flex-1 flex-col items-start p-5 sm:p-6 md:min-h-[340px] md:w-[61%] md:p-6 lg:p-7">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-brand ring-1 ring-blue-100 transition-colors duration-300 group-hover:bg-brand group-hover:text-white dark:bg-blue-950/50 dark:ring-blue-900">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <h3 className="mt-3 text-xl font-bold leading-tight tracking-tight text-ink-primary sm:text-[22px]">
          {title}
        </h3>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-secondary">
          {description}
        </p>
        <a
          href="#service-pricing"
          className="mt-auto inline-flex items-center gap-2 pt-5 text-sm font-bold text-brand transition-colors duration-200 hover:text-brand-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
          aria-label={`Learn more about ${title}`}
        >
          Learn More
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
        </a>
      </div>
      <div className="relative h-48 w-full overflow-hidden sm:h-52 md:absolute md:inset-y-0 md:right-0 md:h-full md:w-[48%] md:[clip-path:polygon(22%_0,100%_0,100%_100%,0_100%)]">
        <img
          src={image}
          alt={imageAlt}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 motion-reduce:transition-none"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/20 via-transparent to-transparent dark:from-slate-950/25" />
      </div>
    </article>
  );
}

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

      {activeTab === "Generator" && (
        <section aria-label="Generator services">
          <div className="mb-5">
            <h2 className="text-xl font-bold tracking-tight text-ink-primary sm:text-2xl">
              Generator Services
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Specialist support for reliable industrial and standby power.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:gap-6">
            {GENERATOR_SERVICES.map((service) => (
              <GeneratorServiceCard key={service.title} service={service} />
            ))}
          </div>
        </section>
      )}

      {/* Pricing Table */}
      <div
        id="service-pricing"
        className="scroll-mt-24 bg-surface-card rounded-2xl border border-surface-border shadow-sm overflow-hidden"
      >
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
