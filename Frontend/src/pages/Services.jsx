import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Cable,
  Droplets,
  Gauge,
  Info,
  Snowflake,
  Wrench,
  Zap,
} from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { bookingPath } from "../utils/routes";
import { whatsappLink } from "../config/site";
import { SectionHeader } from "../components/ui";
import generatorLoadTestImg from "../../Assets/generator-load-test.jpg";
import generatorRepairImg from "../../Assets/generator-repair-overhaul.jpg";
import generatorRoutineImg from "../../Assets/generator-routine-servicing.jpg";
import generatorInstallationImg from "../../Assets/generator-installation-ats.jpg";

const GENERATOR_SERVICES = [
  {
    title: "Generator Load Test",
    description:
      "Measure rated capacity and operating stability with a controlled load-bank test.",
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
    <article className="card-lift bg-surface-card border border-surface-border rounded-lg overflow-hidden flex flex-col sm:flex-row">
      <div className="sm:w-2/5 aspect-[16/10] sm:aspect-auto bg-surface-subtle overflow-hidden">
        <img src={image} alt={imageAlt} loading="lazy" className="w-full h-full object-cover" />
      </div>
      <div className="flex-1 p-5 sm:p-6">
        <Icon className="h-5 w-5 text-accent" aria-hidden="true" />
        <h3 className="mt-3 text-base font-semibold text-ink-primary">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{description}</p>
      </div>
    </article>
  );
}

/** "1,500 – 12,000+" becomes "From ৳ 1,500 to ৳ 12,000+, depending on parts." */
function formatPrice(range) {
  const [low, high] = String(range).split(/\s*[\u2013-]\s*/);
  if (!high) return `৳ ${range}`;
  return `From ৳ ${low} to ৳ ${high}${high.endsWith("+") ? ", depending on parts." : ""}`;
}

const CATEGORY_TABS = [
  { key: "AC", label: "Air Conditioning", sub: "Split, Inverter, Cassette & VRF", Icon: Snowflake },
  { key: "Generator", label: "Power Generators", sub: "Diesel, Gas & ATS systems", Icon: Zap },
];

export default function Services() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "Generator" ? "Generator" : "AC";
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api("/api/public/info")
      .then((res) => setInfo(res.data))
      .catch(() => setInfo(null))
      .finally(() => setLoading(false));
  }, []);

  function switchTab(tab) {
    setSearchParams({ tab }, { replace: true });
  }

  const rows = info?.indicativePricing?.[activeTab] || [];

  return (
    <div className="container-page section-y">
      <SectionHeader
        as="h1"
        title="Engineering services and price ranges"
        description="Prices are indicative sample ranges in BDT. Final charges would be confirmed in a written quotation after on-site diagnosis."
      />

      {/* Category tabs */}
      <div role="tablist" aria-label="Equipment category" className="flex border-b border-surface-border mb-10">
        {CATEGORY_TABS.map(({ key, label, sub, Icon }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchTab(key)}
              className={`-mb-px flex items-center gap-3 px-1 sm:px-2 py-3 mr-6 sm:mr-10 border-b-2 text-left transition-colors ${
                active
                  ? "border-accent text-ink-primary"
                  : "border-transparent text-ink-secondary hover:text-ink-primary"
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? "text-accent" : ""}`} />
              <span>
                <span className="block text-sm font-semibold">{label}</span>
                <span className="hidden sm:block text-xs text-ink-muted">{sub}</span>
              </span>
            </button>
          );
        })}
      </div>

      {activeTab === "Generator" && (
        <section aria-label="Generator services" className="mb-12">
          <h2 className="text-lg font-semibold text-ink-primary mb-5">Generator service lines</h2>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {GENERATOR_SERVICES.map((service) => (
              <GeneratorServiceCard key={service.title} service={service} />
            ))}
          </div>
        </section>
      )}

      {/* Pricing Table */}
      <section
        id="service-pricing"
        className="scroll-mt-24 bg-surface-card rounded-lg border border-surface-border overflow-hidden"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-surface-border flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-ink-primary">
            {activeTab === "AC" ? "Air conditioning" : "Power generator"} price list
          </h2>
          <Link to={bookingPath(user)} className="btn-primary !py-2 !px-4">
            Book {activeTab === "AC" ? "AC" : "Generator"} Service
          </Link>
        </div>

        <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-2.5 bg-surface-muted text-xs font-semibold uppercase tracking-wider text-ink-muted border-b border-surface-border">
          <span className="col-span-4">Service</span>
          <span className="col-span-5">Scope</span>
          <span className="col-span-3 text-right">Indicative price</span>
        </div>

        {loading ? (
          <div className="p-8 text-sm text-ink-muted">Loading service catalog...</div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-sm text-ink-muted">Pricing for this category is not published yet.</div>
        ) : (
          <div className="divide-y divide-surface-border">
            {rows.map((item) => (
              <div
                key={item.service}
                className="px-5 sm:px-6 py-4 grid grid-cols-1 md:grid-cols-12 gap-1.5 md:gap-4 items-center"
              >
                <div className="md:col-span-4 font-semibold text-sm text-ink-primary">{item.service}</div>
                <div className="md:col-span-5 text-sm text-ink-secondary">{item.details}</div>
                <div className="md:col-span-3 md:text-right text-sm font-semibold text-ink-primary tabular-nums">
                  {formatPrice(item.approxPriceBdt)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Visit Fee Notice */}
      <div className="mt-6 border-l-2 border-accent bg-surface-card border-y border-r border-surface-border rounded-r-lg p-5 flex items-start gap-3">
        <Info className="w-4 h-4 text-accent shrink-0 mt-0.5" />
        <div className="text-sm space-y-1">
          <p className="font-semibold text-ink-primary">
            Advance visit fee: ৳{info?.scheduledVisitFee ?? 500} scheduled · ৳{info?.emergencyVisitFee ?? 1000} emergency
          </p>
          <p className="text-ink-secondary">
            Deducted from your final bill if you accept the quotation; non-refundable if you decline.
          </p>
        </div>
      </div>

      <p className="mt-10 text-base text-ink-secondary">
        Not sure which service you need?{" "}
        <a
          href={whatsappLink()}
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-brand underline underline-offset-4"
        >
          Message us on WhatsApp.
        </a>
      </p>
    </div>
  );
}
