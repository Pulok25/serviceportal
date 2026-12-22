import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, MessageCircle, PhoneCall } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { bookingPath } from "../utils/routes";
import { FaqAccordion } from "../components/ui";
import SectionHeader from "../components/ui/SectionHeader";
import heroImg from "../../Assets/Hero.webp";
import Reveal, { EASE } from "../components/ui/Reveal";
import categoryAcImg from "../../Assets/category-ac.jpg";
import categoryGeneratorImg from "../../Assets/category-generator.jpg";

const CATEGORIES = [
  {
    key: "AC",
    label: "Climate systems",
    title: "Air Conditioning",
    linkLabel: "View AC services",
    text: "Installation, servicing and fault repair for residential and commercial systems.",
    types: ["Split", "Inverter", "Cassette", "VRF"],
    img: categoryAcImg,
    alt: "Split air conditioner indoor unit",
  },
  {
    key: "Generator",
    label: "Power systems",
    title: "Power Generators",
    linkLabel: "View generator services",
    text: "Preventive maintenance, diagnostics, overhaul and load testing for standby power.",
    types: ["Diesel", "Gas", "ATS"],
    img: categoryGeneratorImg,
    alt: "Industrial standby power generator",
  },
];

const rise = {
  hidden: { opacity: 0, y: 30 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } },
};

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
      <section className="relative overflow-hidden bg-brand-navy">
        <div className="relative h-[46vh] min-h-[280px] lg:absolute lg:inset-0 lg:h-auto overflow-hidden">
          <img
            src={heroImg}
            alt="GenacFix technician servicing an AC unit beside a standby generator"
            fetchpriority="high"
            className="hero-zoom w-full h-full object-cover object-[78%_center] lg:object-center"
          />
          {/* Single scrim so the headline stays readable over the photo */}
          <div className="hidden lg:block absolute inset-0 bg-gradient-to-r from-brand-navy/95 via-brand-navy/60 to-brand-navy/0" />
        </div>

        <div className="relative container-page py-10 lg:py-0 lg:min-h-[max(640px,calc(100vh-4rem))] flex items-center">
          <motion.div
            className="max-w-2xl space-y-7"
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.12 } } }}
          >
            <motion.p variants={rise} className="text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] text-[#d8b77e]">
              AC &amp; Generator Engineering · Dhaka
            </motion.p>
            <motion.h1 variants={rise} className="font-display text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-semibold leading-[1.08] text-white">
              Service you can verify, from diagnosis to invoice.
            </motion.h1>
            <motion.p variants={rise} className="text-lg sm:text-xl text-white/80 leading-relaxed max-w-xl">
              Fixed visit fees, written diagnosis reports and original parts recorded by serial
              number, tracked in one portal for homes, offices and facilities.
            </motion.p>
            <motion.div variants={rise} className="flex flex-col sm:flex-row gap-3">
              <Link to={bookingPath(user)} className="group btn-primary !bg-white !text-brand-navy hover:!bg-white/90 !text-base !px-7 !py-3.5">
                Book a Service
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link to="/services" className="btn-secondary !bg-transparent !text-white !border-white/40 hover:!border-white !text-base !px-7 !py-3.5">
                View Services &amp; Pricing
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Key facts */}
      <section className="border-b border-surface-border bg-surface-card">
        <dl className="container-page py-8 grid grid-cols-1 sm:grid-cols-3 gap-6">
          {facts.map((f, i) => (
            <Reveal
              key={f.label}
              delay={i * 0.1}
              className={i > 0 ? "sm:pl-8 sm:border-l border-surface-border" : ""}
            >
              <dt className="text-sm text-ink-muted">{f.label}</dt>
              <dd className="mt-1 font-display text-2xl sm:text-3xl font-semibold tabular-nums">{f.value}</dd>
            </Reveal>
          ))}
        </dl>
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
            {CATEGORIES.map((c, i) => (
              <Reveal key={c.key} delay={i * 0.12} className="h-full">
              <article className="group h-full card-lift bg-surface-card border border-surface-border rounded-lg overflow-hidden flex flex-col">
                <div className="aspect-[16/9] overflow-hidden bg-surface-subtle">
                  <img
                    src={c.img}
                    alt={c.alt}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
                  />
                </div>
                <div className="p-6 sm:p-7 flex flex-col flex-1">
                  <p className="eyebrow">{c.label}</p>
                  <h3 className="mt-2 text-xl font-semibold">{c.title}</h3>
                  <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{c.text}</p>
                  <p className="mt-4 text-xs text-ink-muted">{c.types.join(" · ")}</p>
                  <div className="mt-6 pt-5 border-t border-surface-border">
                    <Link to={`/services?tab=${c.key}`} className="link-arrow">
                      {c.linkLabel}
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </article>
              </Reveal>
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
              <Reveal
                as="li"
                delay={idx * 0.1}
                key={step.title}
                className="pt-6 pb-2 sm:pr-6 lg:pl-6 lg:first:pl-0 lg:border-l lg:first:border-l-0 border-surface-border"
              >
                <span className="font-display text-sm font-semibold text-accent tabular-nums">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-3 text-base font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{step.text}</p>
              </Reveal>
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
      <Reveal as="section" className="container-page">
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
      </Reveal>
    </div>
  );
}
