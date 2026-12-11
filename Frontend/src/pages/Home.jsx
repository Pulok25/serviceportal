import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  PhoneCall,
  ShieldCheck,
  Snowflake,
  Zap,
} from "lucide-react";
import { api } from "../api/client";
import { FaqAccordion } from "../components/ui";
import heroImg from "../../Assets/Hero.webp";
import acRepairImg from "../../Assets/ac-service-repair.webp";
import acInstallImg from "../../Assets/ac-installation.webp";
import genMaintImg from "../../Assets/generator-maintenance.webp";
import teamBriefingImg from "../../Assets/team-briefing.jpg";
import teamInstallImg from "../../Assets/team-installation.jpg";
import techMachineryImg from "../../Assets/tech-machinery.jpg";

const EASE_EDITORIAL = [0.22, 1, 0.36, 1];

const GALLERY_ITEMS = [
  {
    img: acInstallImg,
    alt: "HVAC technicians installing insulated copper refrigerant lines on an outdoor commercial AC unit",
    category: "AC Installation",
    title: "Split, Cassette & VRF Commissioning",
  },
  {
    img: teamBriefingImg,
    alt: "Field engineering team conducting an on-site safety and dispatch briefing",
    category: "Field Operations",
    title: "Safety & Dispatch Briefing",
  },
  {
    img: techMachineryImg,
    alt: "Technician inspecting industrial piping and heavy machinery connections",
    category: "Heavy Equipment",
    title: "Machinery & Piping Inspection",
  },
];

/**
 * Scroll-triggered reveal wrapper using IntersectionObserver with safe fallback
 * so content never stays hidden on small viewports or if observers are unavailable.
 */
function RevealOnScroll({
  children,
  className = "",
  direction = "up",
  delay = 0,
}) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return true;
    return !("IntersectionObserver" in window);
  });

  useEffect(() => {
    if (reduce || visible) {
      setVisible(true);
      return undefined;
    }
    const el = ref.current;
    if (!el) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.06, rootMargin: "0px 0px -32px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [reduce, visible]);

  const hiddenTransform =
    direction === "left"
      ? "-translate-x-5"
      : direction === "right"
      ? "translate-x-5"
      : "translate-y-5";

  return (
    <div
      ref={ref}
      style={
        reduce || !delay
          ? undefined
          : { transitionDelay: `${delay}ms` }
      }
      className={`transition-[opacity,transform] duration-500 ease-out will-change-[opacity,transform] ${
        reduce || visible
          ? "opacity-100 translate-x-0 translate-y-0"
          : `opacity-0 ${hiddenTransform}`
      } ${className}`}
    >
      {children}
    </div>
  );
}

export default function Home() {
  const reduce = useReducedMotion();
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

  const steps = [
    [
      "01",
      "Book & Pay Visit Fee",
      `${scheduledFee} BDT Scheduled / ${emergencyFee.toLocaleString()} BDT Emergency via bKash or Nagad`,
    ],
    [
      "02",
      "On-Site Inspection",
      "Qualified technician submits a written diagnosis report",
    ],
    [
      "03",
      "Approve Quotation",
      "Accept or decline before any repair starts (visit fee deducted if accepted)",
    ],
    [
      "04",
      "Verified Completion",
      "Serial/batch parts logged with PDF invoice & dual warranty",
    ],
  ];

  const heroReveal = (delay = 0) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 16 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.45, delay, ease: EASE_EDITORIAL },
        };

  return (
    <div className="bg-surface-canvas text-ink-primary overflow-x-hidden">
      {/* Full-Width Photographic Hero */}
      <section className="relative md:min-h-[580px] lg:min-h-[640px] flex items-center overflow-hidden bg-neutral-900">
        <motion.img
          src={heroImg}
          alt="GENAC Fix technician servicing an outdoor AC unit alongside a commercial diesel generator"
          fetchPriority="high"
          initial={reduce ? false : { opacity: 0.85, scale: 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: EASE_EDITORIAL }}
          className="absolute inset-0 w-full h-full object-cover object-[65%_center] md:object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-black/20"
        />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-7 sm:py-16 lg:py-24 w-full">
          <div className="max-w-2xl space-y-3 sm:space-y-5 lg:space-y-6 text-white">
            <motion.div {...heroReveal(0)}>
              <span className="inline-flex items-center gap-2 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[11px] sm:text-xs font-medium text-white">
                <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-400 shrink-0" />
                Dhaka AC &amp; Generator Engineering Portal
              </span>
            </motion.div>

            <motion.h1
              {...heroReveal(0.05)}
              className="text-2xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.1]"
            >
              Diagnose first. Quote clearly. Repair with{" "}
              <em className="editorial-accent font-normal text-white/95">
                confidence.
              </em>
            </motion.h1>

            <motion.p
              {...heroReveal(0.1)}
              className="text-xs sm:text-lg text-white/85 leading-relaxed max-w-xl"
            >
              Scheduled and emergency servicing for residential, commercial, and
              industrial air conditioners and power generators—with original
              catalog parts and full digital service history.
            </motion.p>

            <motion.div
              {...heroReveal(0.14)}
              className="flex flex-wrap items-center gap-2 sm:gap-3 pt-0.5 sm:pt-1"
            >
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-full bg-white text-ink-primary font-medium text-xs sm:text-sm px-4 py-2.5 sm:px-6 sm:py-3.5 transition-all duration-200 hover:bg-neutral-100 active:scale-[0.98]"
              >
                Book a Service
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </Link>
              <Link
                to="/services"
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-full bg-black/50 backdrop-blur-md text-white border border-white/30 font-medium text-xs sm:text-sm px-4 py-2.5 sm:px-6 sm:py-3.5 transition-all duration-200 hover:bg-black/70 active:scale-[0.98]"
              >
                View Indicative Pricing
              </Link>
              <Link
                to="/emergency"
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-full bg-red-600 text-white font-medium text-xs sm:text-sm px-4 py-2.5 sm:px-5 sm:py-3.5 transition-all duration-200 hover:bg-red-700 active:scale-[0.98]"
              >
                <PhoneCall className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                Emergency Desk
              </Link>
            </motion.div>

            <motion.nav
              {...heroReveal(0.18)}
              aria-label="Quick section links"
              className="flex flex-wrap items-center gap-x-4 sm:gap-x-5 gap-y-1.5 pt-1 sm:pt-2 text-[11px] sm:text-xs text-white/75"
            >
              <a href="#workflow" className="hover:text-white transition-colors underline underline-offset-4">
                How It Works
              </a>
              <a href="#ac-services" className="hover:text-white transition-colors underline underline-offset-4">
                AC Services
              </a>
              <a href="#generator-services" className="hover:text-white transition-colors underline underline-offset-4">
                Generator Services
              </a>
              <a href="#faq" className="hover:text-white transition-colors underline underline-offset-4">
                FAQs
              </a>
            </motion.nav>
          </div>
        </div>
      </section>

      {/* 4-Step Transparent Service Workflow */}
      <section id="workflow" className="scroll-mt-24 border-b border-surface-border bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <RevealOnScroll className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                How Every Job Works
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-ink-primary mt-1">
                Zero repair starts without{" "}
                <em className="editorial-accent">your</em> approval
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-muted text-xs font-medium text-ink-primary">
              <ShieldCheck className="w-3.5 h-3.5" />
              4-Step Written Guarantee
            </span>
          </RevealOnScroll>

          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-surface-border border border-surface-border rounded-2xl overflow-hidden">
            {steps.map(([num, title, sub], idx) => (
              <li key={num} className="bg-white p-5 sm:p-6">
                <RevealOnScroll delay={idx * 65} className="space-y-2">
                  <span className="font-mono text-xs font-semibold text-ink-secondary">
                    {num}
                  </span>
                  <p className="font-semibold text-base text-ink-primary">
                    {title}
                  </p>
                  <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
                    {sub}
                  </p>
                </RevealOnScroll>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Alternating Image-Text Section 1: Air Conditioner Services */}
      <section id="ac-services" className="scroll-mt-24 max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-24 overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
          <RevealOnScroll direction="left" className="lg:col-span-6">
            <div className="aspect-[4/3] rounded-3xl overflow-hidden bg-surface-muted group">
              <img
                src={acRepairImg}
                alt="HVAC technician using a digital multimeter and manifold gauge to service a split inverter air conditioner"
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-500 ease-out md:group-hover:scale-[1.03]"
              />
            </div>
          </RevealOnScroll>

          <RevealOnScroll direction="right" delay={80} className="lg:col-span-6 space-y-5 sm:space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-muted text-xs font-medium text-ink-primary">
              <Snowflake className="w-3.5 h-3.5" />
              Air Conditioner Engineering
            </div>

            <h2 className="text-2xl sm:text-4xl font-bold text-ink-primary leading-tight">
              Precision AC repair, installation &amp;{" "}
              <em className="editorial-accent">preventive</em> care
            </h2>

            <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
              Dedicated AC managers and specialized technicians handle Split,
              Inverter, Cassette, and VRF units across Dhaka—from deep jet-wash
              servicing to refrigerant leak and PCB diagnostics.
            </p>

            <ul className="space-y-3 pt-1">
              {[
                "Written on-site inspection before any component replacement",
                "Original importer-backed parts with serial/batch tracking",
                "Digital service history & labour warranty per AC unit",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-sm text-ink-primary"
                >
                  <CheckCircle2 className="w-4 h-4 text-ink-primary shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="pt-2 flex flex-wrap gap-3">
              <Link to="/services?tab=AC" className="btn-pill-primary">
                Explore AC Pricing
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/register" className="btn-pill-outline">
                Book AC Service
              </Link>
            </div>
          </RevealOnScroll>
        </div>
      </section>

      {/* Alternating Image-Text Section 2: Power Generator Services */}
      <section
        id="generator-services"
        className="scroll-mt-24 bg-surface-muted/60 border-y border-surface-border overflow-hidden"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
            <RevealOnScroll
              direction="left"
              delay={80}
              className="lg:col-span-6 order-2 lg:order-1 space-y-5 sm:space-y-6"
            >
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-surface-border text-xs font-medium text-ink-primary">
                <Zap className="w-3.5 h-3.5" />
                Power Generator Engineering
              </div>

              <h2 className="text-2xl sm:text-4xl font-bold text-ink-primary leading-tight">
                Reliable diesel &amp; gas generator{" "}
                <em className="editorial-accent">performance</em>
              </h2>

              <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
                Separate Generator engineering oversight for kVA-rated backup
                systems—covering ATS panel wiring, lube oil &amp; filter
                servicing, AVR/alternator repair, and controlled load testing.
              </p>

              <ul className="space-y-3 pt-1">
                {[
                  "Scheduled oil, coolant, and filter maintenance intervals",
                  "ATS & alternator fault diagnosis with written quotations",
                  "Full PDF service reports and dual labour/parts warranty",
                ].map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm text-ink-primary"
                  >
                    <CheckCircle2 className="w-4 h-4 text-ink-primary shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2 flex flex-wrap gap-3">
                <Link to="/services?tab=Generator" className="btn-pill-primary">
                  Explore Generator Pricing
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link to="/register" className="btn-pill-outline">
                  Book Generator Service
                </Link>
              </div>
            </RevealOnScroll>

            <RevealOnScroll direction="right" className="lg:col-span-6 order-1 lg:order-2">
              <div className="aspect-[4/3] rounded-3xl overflow-hidden bg-surface-muted group">
                <img
                  src={genMaintImg}
                  alt="Power engineering technician testing an industrial diesel generator engine bay with a digital clamp meter"
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 ease-out md:group-hover:scale-[1.03]"
                />
              </div>
            </RevealOnScroll>
          </div>
        </div>
      </section>

      {/* Field & Service Photography Gallery */}
      <section id="gallery" className="scroll-mt-24 max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-24">
        <RevealOnScroll className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div className="max-w-xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Field Engineering
            </p>
            <h2 className="text-2xl sm:text-4xl font-bold text-ink-primary">
              Built for homes, offices &amp;{" "}
              <em className="editorial-accent">industrial</em> sites
            </h2>
          </div>
          <Link to="/about" className="btn-pill-outline self-start sm:self-auto">
            Meet Our Team
            <ArrowRight className="w-4 h-4" />
          </Link>
        </RevealOnScroll>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {GALLERY_ITEMS.map((item, idx) => (
            <RevealOnScroll key={item.title} delay={idx * 90}>
              <figure className="group space-y-3">
                <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-surface-muted border border-surface-border">
                  <img
                    src={item.img}
                    alt={item.alt}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out md:group-hover:scale-[1.03]"
                  />
                </div>
                <figcaption className="space-y-0.5 px-1">
                  <p className="text-xs font-medium text-ink-secondary">
                    {item.category}
                  </p>
                  <p className="text-base font-semibold text-ink-primary">
                    {item.title}
                  </p>
                </figcaption>
              </figure>
            </RevealOnScroll>
          ))}
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="scroll-mt-24 border-t border-surface-border bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
            <RevealOnScroll className="lg:col-span-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                Common Questions
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-ink-primary leading-tight">
                Clear rules before{" "}
                <em className="editorial-accent">you</em> book
              </h2>
              <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
                Every visit fee, quotation approval, and warranty term is
                transparent from day one.
              </p>
              <div className="pt-2">
                <Link to="/legal/agreement" className="btn-pill-outline">
                  Read Customer Agreement
                </Link>
              </div>
            </RevealOnScroll>

            <RevealOnScroll delay={90} className="lg:col-span-7">
              <FaqAccordion items={faqs} defaultOpen={0} />
            </RevealOnScroll>
          </div>
        </div>
      </section>

      {/* Photographic Closing CTA */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-8">
        <RevealOnScroll>
          <div className="relative rounded-3xl overflow-hidden bg-neutral-900 min-h-[340px] sm:min-h-[360px] flex items-center group">
            <img
              src={teamInstallImg}
              alt="GENAC Fix commercial installation and maintenance crew at work"
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out md:group-hover:scale-[1.02]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/70 to-black/45"
            />

            <div className="relative p-6 sm:p-14 max-w-2xl space-y-5 text-white">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/75">
                Preventive Maintenance &amp; On-Demand Repair
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight">
                Ready for transparent AC &amp; Generator{" "}
                <em className="editorial-accent">servicing?</em>
              </h2>
              <p className="text-sm sm:text-base text-white/85 leading-relaxed">
                Register your equipment once, track every diagnosis and original
                part, and receive automatic 7-day maintenance reminders.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-white text-ink-primary font-medium text-sm px-6 py-3.5 transition-all duration-200 hover:bg-neutral-100 active:scale-[0.98]"
                >
                  Get Started Now
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/services"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-black/50 backdrop-blur-md text-white border border-white/30 font-medium text-sm px-6 py-3.5 transition-all duration-200 hover:bg-black/70 active:scale-[0.98]"
                >
                  Explore Pricing
                </Link>
                {whatsappDigits && (
                  <a
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald-600 text-white font-medium text-sm px-5 py-3.5 transition-all duration-200 hover:bg-emerald-700 active:scale-[0.98]"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp Desk
                  </a>
                )}
              </div>
            </div>
          </div>
        </RevealOnScroll>
      </section>
    </div>
  );
}
