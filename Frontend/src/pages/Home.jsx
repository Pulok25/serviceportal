import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, MessageCircle } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { bookingPath } from "../utils/routes";
import { whatsappLink } from "../config/site";
import { FaqAccordion } from "../components/ui";
import SectionHeader from "../components/ui/SectionHeader";
import heroImg from "../../Assets/Hero.webp";
import Reveal, { EASE } from "../components/ui/Reveal";
import categoryAcImg from "../../Assets/category-ac.jpg";
import categoryGeneratorImg from "../../Assets/category-generator.jpg";

const CATEGORIES = [
  {
    key: "AC",
    title: "Air Conditioning",
    linkLabel: "View AC services",
    text: "Installation, servicing and repair.",
    types: ["Split", "Inverter", "Cassette", "VRF"],
    img: categoryAcImg,
    alt: "Split air conditioner indoor unit",
  },
  {
    key: "Generator",
    title: "Power Generators",
    linkLabel: "View generator services",
    text: "Servicing, load testing and repair.",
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

  const facts = [
    { label: "Scheduled visit", value: `৳${scheduledFee.toLocaleString()}` },
    { label: "Emergency visit", value: `৳${emergencyFee.toLocaleString()}` },
    { label: "Emergency hours", value: `${emergencyStart}–${emergencyEnd}` },
  ];

  const steps = [
    {
      title: "Book and pay visit fee",
      text: "Visit fee paid in advance.",
    },
    {
      title: "On-site diagnosis",
      text: "A technician inspects and reports in writing.",
    },
    {
      title: "Approve the quotation",
      text: "Accept or decline in your portal.",
    },
    {
      title: "Completion and invoice",
      text: "Parts logged by serial or batch number.",
    },
  ];

  const faqs = [
    {
      q: "How does the advance visit fee work?",
      a: "Pay the visit fee in advance. It is deducted from your bill if you accept the quotation, and not refunded if you decline. See the Customer Agreement, section 1. This demo takes no payments.",
    },
    {
      q: "Are spare parts guaranteed to be original?",
      a: "Only importer-backed parts are installed, recorded by serial or batch number on your invoice. This demo shows sample data.",
    },
    {
      q: "When are emergency bookings accepted?",
      a: "Daily, 10:00 to 18:00 (Dhaka time). Outside these hours, the earliest scheduled slot is offered.",
    },
    {
      q: "How long is the warranty?",
      a: "Labour warranty: 1 month for servicing, 3 for repairs, 6 for installation. Only for work booked and paid through GenacFix.",
    },
    {
      q: "Can I cancel a booking?",
      a: "Free until a technician is assigned. See the Customer Agreement.",
    },
    {
      q: "Which areas do you serve?",
      a: "The live service covers Dhaka only.",
    },
  ];

  return (
    <div className="bg-surface-canvas text-ink-primary">
      {/* Hero */}
      <section className="relative overflow-hidden bg-brand-navy">
        <div className="relative h-[46vh] min-h-[280px] lg:absolute lg:inset-0 lg:h-auto overflow-hidden">
          <img
            src={heroImg}
            alt="Technician servicing an industrial generator"
            fetchpriority="high"
            className="hero-zoom w-full h-full object-cover object-[76%_center] lg:object-center"
          />
          {/* Single scrim so the headline stays readable over the photo */}
          <div className="hidden lg:block absolute inset-0 bg-gradient-to-r from-brand-navy/95 via-brand-navy/70 via-35% to-brand-navy/0 to-70%" />
        </div>

        <div className="relative container-page py-10 lg:py-0 lg:min-h-[max(640px,calc(100vh-4rem))] flex items-center">
          <motion.div
            className="max-w-2xl lg:max-w-[52%] space-y-7"
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.12 } } }}
          >
            <motion.h1 variants={rise} className="font-display text-4xl sm:text-5xl xl:text-6xl font-semibold leading-[1.1] text-white">
              Complete AC &amp; Generator Maintenance and Repair Solutions.
            </motion.h1>
            <motion.p variants={rise} className="text-lg sm:text-xl text-white/80 leading-relaxed max-w-xl">
              AC and generator repair and maintenance for homes, offices and businesses.
            </motion.p>
            <motion.div variants={rise} className="flex flex-col sm:flex-row gap-3">
              <Link to={bookingPath(user)} className="group btn-primary !bg-white !text-brand-navy hover:!bg-white/90 !text-base !px-7 !py-3.5">
                Book a Service
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <a
                href={whatsappLink()}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary !bg-transparent !text-white !border-white/40 hover:!border-white !text-base !px-7 !py-3.5"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp us
              </a>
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
            title="Two specialist divisions"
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
                  <h3 className="text-xl font-semibold">{c.title}</h3>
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
            title="How a job works"
            description="No repair starts without your approval of a written quotation."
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
              title="Fees, parts and emergency cover"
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
              Schedule a visit.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-white/70 leading-relaxed">
              Book in a few minutes.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <Link to={bookingPath(user)} className="btn-primary !bg-white !text-brand-navy hover:!bg-white/90">
              Book a Service
            </Link>
            <a
              href={whatsappLink()}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary !bg-transparent !text-white !border-white/30 hover:!border-white/70"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp us
            </a>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
