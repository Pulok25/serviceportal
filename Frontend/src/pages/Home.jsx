import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MessageCircle, PhoneCall } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { bookingPath } from "../utils/routes";
import { FaqAccordion } from "../components/ui";
import SectionHeader from "../components/ui/SectionHeader";
import fieldWorkImg from "../../Assets/TechnicianWork.jpeg";
import categoryAcImg from "../../Assets/category-ac.jpg";
import categoryGeneratorImg from "../../Assets/category-generator.jpg";

const CATEGORIES = [
  {
    key: "AC",
    label: "Climate systems",
    title: "Air Conditioning",
    text: "Installation, servicing and fault repair for residential and commercial systems.",
    types: ["Split", "Inverter", "Cassette", "VRF"],
    img: categoryAcImg,
    alt: "Split air conditioner indoor unit",
  },
  {
    key: "Generator",
    label: "Power systems",
    title: "Power Generators",
    text: "Preventive maintenance, diagnostics, overhaul and load testing for standby power.",
    types: ["Diesel", "Gas", "ATS"],
    img: categoryGeneratorImg,
    alt: "Industrial standby power generator",
  },
];

export default function Home() {
  const { user } = useAuth();
  const [info, setInfo] = useState(null);

  useEffect(() => {
    api("/api/public/info")
      .then((res) => setInfo(res.data))
      .catch(() => {});
  }, []);

  const scheduledFee = info?.scheduledVisitFee ?? 500;
  const emergencyFee = info?.emergencyVisitFee ?? 1000;
  const emergencyStart = info?.emergencyHours?.start || "10:00";
  const emergencyEnd = info?.emergencyHours?.end || "18:00";
  const whatsappDigits = (info?.whatsappNumber || "").replace(/\D/g, "");

  const facts = [
    { label: "Scheduled visit", value: `৳${scheduledFee.toLocaleString()}` },
    { label: "Emergency visit", value: `৳${emergencyFee.toLocaleString()}` },
    { label: "Emergency hours", value: `${emergencyStart}–${emergencyEnd}` },
  ];

  const steps = [
    {
      title: "Book & pay visit fee",
      text: `৳${scheduledFee} scheduled or ৳${emergencyFee.toLocaleString()} emergency, via bKash or Nagad.`,
    },
    {
      title: "On-site diagnosis",
      text: "A qualified technician inspects the unit and submits a written report.",
    },
    {
      title: "Approve the quotation",
      text: "Accept or decline in your portal. No repair starts without approval.",
    },
    {
      title: "Verified completion",
      text: "Installed parts are logged by serial or batch number on your invoice.",
    },
  ];

  const faqs = [
    {
      q: "How does the advance visit fee work?",
      a: `You pay ${scheduledFee} BDT (Scheduled) or ${emergencyFee.toLocaleString()} BDT (Emergency) via bKash or Nagad and submit the TrxID. If you accept the repair quotation, the visit fee is deducted from your final bill. If you decline, it covers the technician's inspection visit.`,
    },
    {
      q: "Are spare parts guaranteed to be original?",
      a: "Yes. Technicians only install parts from the GenacFix importer-backed catalog and record each part's serial or batch number directly on your service report and PDF invoice.",
    },
    {
      q: "When are emergency bookings accepted?",
      a: `Emergency bookings are accepted during official emergency hours (${emergencyStart} – ${emergencyEnd} Asia/Dhaka), subject to qualified technician availability. Outside those hours, we offer the earliest scheduled slot.`,
    },
  ];

  return (
    <div className="bg-surface-canvas text-ink-primary">
      {/* Hero */}
      <section className="border-b border-surface-border">
        <div className="container-page py-14 sm:py-20 grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-7 space-y-7">
            <p className="eyebrow">AC &amp; Generator Engineering · Dhaka</p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold leading-[1.15] text-ink-primary max-w-xl">
              Service you can verify, from diagnosis to invoice.
            </h1>
            <p className="text-base sm:text-lg text-ink-secondary leading-relaxed max-w-xl">
              Fixed visit fees, written diagnosis reports and original parts recorded by serial
              number — tracked in one portal for homes, offices and facilities.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link to={bookingPath(user)} className="btn-primary">
                Book a Service
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/services" className="btn-secondary">
                View Services &amp; Pricing
              </Link>
            </div>

            <dl className="grid grid-cols-3 border-t border-surface-border pt-6 max-w-xl">
              {facts.map((f, i) => (
                <div key={f.label} className={i > 0 ? "pl-4 sm:pl-6 border-l border-surface-border" : ""}>
                  <dt className="text-[11px] sm:text-xs text-ink-muted">{f.label}</dt>
                  <dd className="mt-1 font-display text-base sm:text-xl font-semibold tabular-nums">
                    {f.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <figure className="lg:col-span-5">
            <div className="overflow-hidden rounded-lg border border-surface-border aspect-[4/3] lg:aspect-[4/5] bg-surface-subtle">
              <img
                src={fieldWorkImg}
                alt="GenacFix technician replacing a fuel filter on a diesel generator"
                className="w-full h-full object-cover"
              />
            </div>
            <figcaption className="mt-3 text-xs text-ink-muted">
              Generator filter service by a GenacFix field technician.
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Categories */}
      <section className="section-y">
        <div className="container-page">
          <SectionHeader
            eyebrow="What we service"
            title="Two specialist divisions"
            description="Each category has its own manager and qualified technicians, so your equipment is handled by people who work on it every day."
          />
          <div className="grid md:grid-cols-2 gap-6">
            {CATEGORIES.map((c) => (
              <article
                key={c.key}
                className="group bg-surface-card border border-surface-border rounded-lg overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/9] overflow-hidden bg-surface-subtle">
                  <img
                    src={c.img}
                    alt={c.alt}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02] motion-reduce:transition-none"
                  />
                </div>
                <div className="p-6 sm:p-7 flex flex-col flex-1">
                  <p className="eyebrow">{c.label}</p>
                  <h3 className="mt-2 text-xl font-semibold">{c.title}</h3>
                  <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{c.text}</p>
                  <p className="mt-4 text-xs text-ink-muted">{c.types.join(" · ")}</p>
                  <div className="mt-6 pt-5 border-t border-surface-border">
                    <Link to={`/services?tab=${c.key}`} className="link-arrow">
                      View {c.title.toLowerCase()} services
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Process */}
      <section className="section-y bg-surface-card border-y border-surface-border">
        <div className="container-page">
          <SectionHeader
            eyebrow="How it works"
            title="Four steps, approved by you"
            description="Every job follows the same documented process. Service is currently available inside Dhaka."
          />
          <ol className="grid sm:grid-cols-2 lg:grid-cols-4 border-t border-surface-border">
            {steps.map((step, idx) => (
              <li
                key={step.title}
                className="pt-6 pb-2 sm:pr-6 lg:pl-6 lg:first:pl-0 lg:border-l lg:first:border-l-0 border-surface-border"
              >
                <span className="font-display text-sm font-semibold text-accent tabular-nums">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-3 text-base font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="section-y">
        <div className="container-page grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <SectionHeader
              eyebrow="Questions"
              title="Fees, parts and emergency cover"
              description="The full terms on visit fees, warranties and cancellations are in the customer agreement."
              className="!mb-5"
            />
            <Link to="/legal/agreement" className="link-arrow">
              Read the customer agreement
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="lg:col-span-7">
            <FaqAccordion items={faqs} defaultOpen={0} />
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container-page">
        <div className="rounded-lg bg-brand-navy dark:bg-surface-card dark:border dark:border-surface-border px-6 py-10 sm:px-12 sm:py-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-semibold text-white">
              Schedule a diagnostic visit.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-white/70 leading-relaxed">
              Create an account, register your equipment and book a visit in a few minutes.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <Link to={bookingPath(user)} className="btn-primary !bg-white !text-brand-navy hover:!bg-white/90">
              Book a Service
            </Link>
            {whatsappDigits ? (
              <a
                href={`https://wa.me/${whatsappDigits}`}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary !bg-transparent !text-white !border-white/30 hover:!border-white/70"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </a>
            ) : (
              <Link
                to="/emergency"
                className="btn-secondary !bg-transparent !text-white !border-white/30 hover:!border-white/70"
              >
                <PhoneCall className="w-4 h-4" />
                Emergency Desk
              </Link>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
