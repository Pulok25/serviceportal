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
      className={`transition-[opacity,transform] duration-500 ease-out will-change-[opacity,transform] ${reduce || visible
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
  const [activeTab, setActiveTab] = useState("AC");

  useEffect(() => {
    api("/api/public/info")
      .then((res) => setInfo(res.data))
      .catch(() => { });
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
    {
      num: "01",
      title: "Book & Pay",
      sub: `${scheduledFee} BDT Scheduled / ${emergencyFee.toLocaleString()} BDT Emergency`,
      icon: <CheckCircle2 className="w-5 h-5 text-brand" />,
    },
    {
      num: "02",
      title: "Diagnostic Inspection",
      sub: "Qualified technician submits a written diagnosis report",
      icon: <CheckCircle2 className="w-5 h-5 text-brand" />,
    },
    {
      num: "03",
      title: "Approve Quotation",
      sub: "Accept or decline before any repair starts",
      icon: <CheckCircle2 className="w-5 h-5 text-brand" />,
    },
    {
      num: "04",
      title: "Verified Completion",
      sub: "Serial/batch parts logged with PDF invoice",
      icon: <CheckCircle2 className="w-5 h-5 text-brand" />,
    },
  ];

  const heroReveal = (delay = 0) =>
    reduce
      ? {}
      : {
        initial: { opacity: 0, y: 20 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.5, delay, ease: EASE_EDITORIAL },
      };

  return (
    <div className="bg-surface-canvas text-ink-primary overflow-x-hidden font-sans">
      {/* SaaS Hero with Announcement Badge */}
      <section className="relative pt-16 pb-20 sm:pt-24 sm:pb-32 overflow-hidden">
        {/* Background Decorative Blob */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-full -z-10 opacity-30">
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-brand/10 blur-[120px]" />
          <div className="absolute bottom-[10%] right-[-10%] w-[35%] h-[35%] rounded-full bg-pastel-lavender/40 blur-[100px]" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="text-center max-w-4xl mx-auto space-y-8">
            <motion.div {...heroReveal(0)} className="flex justify-center">
              <Link
                to="/register"
                className="group inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-brand/5 border border-brand/10 hover:border-brand/20 transition-all"
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-brand"></span>
                </span>
                <span className="text-xs font-semibold text-brand tracking-wide">
                 Generator Repair and service Portal
                </span>
                <ArrowRight className="w-3 h-3 text-brand transition-transform group-hover:translate-x-0.5" />
              </Link>
            </motion.div>

            <motion.h1
              {...heroReveal(0.08)}
              className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-ink-primary leading-[1.05]"
            >
              Engineering care for your{" "}
              <span className="text-brand">AC &amp; Generator.</span>
            </motion.h1>

            <motion.p
              {...heroReveal(0.16)}
              className="text-lg sm:text-xl text-ink-secondary leading-relaxed max-w-2xl mx-auto"
            >
              GenacFix brings transparency to Dhaka with fixed visit fees, written diagnoses,
              and importer-backed parts tracking.
            </motion.p>

            <motion.div
              {...heroReveal(0.24)}
              className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4"
            >
              <Link to="/register" className="btn-pill-primary w-full sm:w-auto text-base px-8 py-4 shadow-float">
                Book a Service
              </Link>
              <Link to="/services" className="btn-pill-soft w-full sm:w-auto text-base px-8 py-4">
                View Pricing
              </Link>
              <Link to="/emergency" className="flex items-center gap-2 text-sm font-semibold text-red-600 dark:text-red-400 hover:text-red-700 dark:text-red-300 transition-colors">
                <div className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
                Emergency Desk
              </Link>
            </motion.div>

            <motion.div
              {...heroReveal(0.32)}
              className="pt-12 grid grid-cols-2 md:grid-cols-4 gap-8 opacity-60 grayscale hover:grayscale-0 transition-all duration-500"
            >
              {/* Trust labels instead of logos for generic feel */}
              <div className="flex items-center justify-center gap-2">
                <ShieldCheck className="w-5 h-5" />
                <span className="text-sm font-bold tracking-tight">ORIGINAL PARTS</span>
              </div>
              <div className="flex items-center justify-center gap-2">
                <Zap className="w-5 h-5" />
                <span className="text-sm font-bold tracking-tight">Emergency Technical Support</span>
              </div>
              <div className="flex items-center justify-center gap-2">
                <Snowflake className="w-5 h-5" />
                <span className="text-sm font-bold tracking-tight">AC EXPERTISE</span>
              </div>
              <div className="flex items-center justify-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                <span className="text-sm font-bold tracking-tight">WRITTEN QUOTES</span>
              </div>
            </motion.div>
          </div>

          {/* Floating Hero Widget - Isomeet Style */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4, ease: EASE_EDITORIAL }}
            className="mt-20 relative max-w-5xl mx-auto"
          >
            <div className="bg-surface-card rounded-[2rem] border border-surface-border shadow-2xl overflow-hidden aspect-[16/9] sm:aspect-[21/9] lg:aspect-[2.4/1]">
              <img
                src={heroImg}
                alt="GenacFix Service"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

              {/* Overlapping Info Card */}
              <div className="absolute bottom-6 left-6 right-6 sm:bottom-10 sm:left-10 p-6 sm:p-8 bg-surface-card/95 backdrop-blur-md rounded-2xl border border-surface-border shadow-xl max-w-md hidden sm:block">
                <div className="flex items-center gap-3 mb-4">
                  <div className="px-2.5 py-1 rounded-md bg-brand/10 text-brand text-[10px] font-bold tracking-wider uppercase">
                    Live Diagnostics
                  </div>
                  <div className="text-xs text-ink-secondary">Job ID: #GFX-8902</div>
                </div>
                <h3 className="text-xl font-bold text-ink-primary mb-2">Real-time Repair Tracking</h3>
                <p className="text-sm text-ink-secondary">
                  Track every step from visit fee verification to final invoice payment on our digital portal.
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Segmented Category Switcher - Isomeet Pattern */}
      <section className="py-20 bg-surface-subtle/50 border-y border-surface-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-6">Expertise in both major systems</h2>
            <div className="inline-flex p-1 bg-surface-card rounded-full border border-surface-border shadow-sm">
              <button
                onClick={() => setActiveTab("AC")}
                className={`px-6 py-2 rounded-full text-sm font-semibold transition-all ${activeTab === "AC" ? "bg-brand text-white shadow-md" : "text-ink-secondary hover:text-brand"}`}
              >
                Air Conditioning
              </button>
              <button
                onClick={() => setActiveTab("Generator")}
                className={`px-6 py-2 rounded-full text-sm font-semibold transition-all ${activeTab === "Generator" ? "bg-brand text-white shadow-md" : "text-ink-secondary hover:text-brand"}`}
              >
                Diesel &amp; Gas Generator
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center min-h-[400px]">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: activeTab === "AC" ? -20 : 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5 }}
              className="space-y-6"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-card border border-surface-border text-xs font-bold text-brand dark:text-blue-400 uppercase tracking-wider">
                {activeTab === "AC" ? <Snowflake className="w-3 h-3" /> : <Zap className="w-3 h-3" />}
                {activeTab === "AC" ? "HVAC Engineering" : "Power Engineering"}
              </div>
              <h3 className="text-3xl sm:text-4xl font-bold text-ink-primary">
                {activeTab === "AC"
                  ? "Precision care for Split, Cassette & VRF units"
                  : "Reliable industrial backup power performance"}
              </h3>
              <p className="text-lg text-ink-secondary leading-relaxed">
                {activeTab === "AC"
                  ? "From deep jet-wash servicing to PCB diagnostics, our AC managers verify every inspection report before you pay for repairs."
                  : "We handle kVA-rated backup systems—covering ATS panel wiring, lube oil servicing, and alternators with full digital reports."}
              </p>
              <ul className="space-y-4">
                {(activeTab === "AC"
                  ? ["Written on-site inspection report", "Importer-backed parts tracking", "Digital labour warranty"]
                  : ["Scheduled oil & coolant maintenance", "ATS & Alternator fault diagnosis", "Load testing with PDF reports"]
                ).map(item => (
                  <li key={item} className="flex items-center gap-3 font-medium text-ink-primary">
                    <div className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    {item}
                  </li>
                ))}
              </ul>
              <div className="pt-4 flex gap-4">
                <Link to={`/services?tab=${activeTab}`} className="btn-pill-primary">View Pricing</Link>
                <Link to="/register" className="btn-pill-outline">Book Now</Link>
              </div>
            </motion.div>

            <motion.div
              key={`${activeTab}-img`}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className="rounded-3xl overflow-hidden aspect-[4/3] shadow-2xl border-4 border-white"
            >
              <img
                src={activeTab === "AC" ? acRepairImg : genMaintImg}
                alt={activeTab}
                className="w-full h-full object-cover"
              />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Clean Workflow Bento Grid */}
      <section className="py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-16">
          <div className="max-w-2xl space-y-4">
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight">The 4-Step Guarantee</h2>
            <p className="text-lg text-ink-secondary">No repairs begin without your written approval. Transparent, start to finish.</p>
          </div>
          <div className="px-5 py-2.5 rounded-2xl bg-brand/5 border border-brand/10 text-brand font-bold text-sm">
            We Provide our service inside Dhaka
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step, idx) => (
            <RevealOnScroll key={step.num} delay={idx * 100} className="h-full">
              <div className="group h-full p-8 bg-surface-card border border-surface-border rounded-[2rem] hover:border-brand/40 hover:shadow-xl transition-all duration-300 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-surface-muted flex items-center justify-center text-brand font-bold text-xl group-hover:bg-brand group-hover:text-white transition-colors">
                    {step.num}
                  </div>
                  <h4 className="text-xl font-bold text-ink-primary">{step.title}</h4>
                  <p className="text-sm text-ink-secondary leading-relaxed">{step.sub}</p>
                </div>
              </div>
            </RevealOnScroll>
          ))}
        </div>
      </section>

      {/* FAQ Accordion - Modern Minimalist */}
      <section id="faq" className="py-24 bg-surface-muted/30 border-t border-surface-border">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
            <div className="lg:col-span-5 space-y-6">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">Got questions? We've got answers.</h2>
              <p className="text-lg text-ink-secondary leading-relaxed">
                Transparency is at the heart of GenacFix. Read our customer agreement for full details on visit fees and warranties.
              </p>
              <div className="pt-4">
                <Link to="/legal/agreement" className="inline-flex items-center gap-2 font-bold text-brand hover:underline decoration-2 underline-offset-4">
                  Read customer agreement
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
            <div className="lg:col-span-7">
              <FaqAccordion items={faqs} defaultOpen={0} />
            </div>
          </div>
        </div>
      </section>

      {/* Floating Dark CTA Section */}
      <section className="px-4 sm:px-6 lg:px-8 pb-12">
        <div className="max-w-7xl mx-auto relative rounded-[3rem] bg-neutral-950 p-8 sm:p-20 overflow-hidden text-center sm:text-left">
          {/* Decorative Glow */}
          <div className="absolute top-0 right-0 w-1/2 h-full bg-brand/20 blur-[140px] -z-0" />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-[1.1]">
                Ready for professional <br className="hidden sm:block" />
                <span className="text-brand">Engineering care?</span>
              </h2>
              <p className="text-lg text-neutral-400 max-w-xl mx-auto sm:mx-0">
                Join 1,200+ facility managers and homeowners who trust GenacFix for transparent repair workflows.
              </p>
              <div className="flex flex-col sm:flex-row items-center gap-4 pt-4">
                <Link to="/register" className="inline-flex items-center justify-center gap-2 rounded-full bg-surface-card text-ink-primary font-medium text-sm hover:bg-neutral-200 transition-all w-full sm:w-auto px-8 py-4">
                  Book Service Now
                </Link>
                {whatsappDigits && (
                  <a
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-3 px-6 py-4 rounded-full bg-neutral-800 text-white font-semibold hover:bg-neutral-700 transition-all w-full sm:w-auto justify-center"
                  >
                    <MessageCircle className="w-5 h-5 text-emerald-500" />
                    WhatsApp Desk
                  </a>
                )}
              </div>
            </div>

            <div className="relative hidden lg:block">
              <div className="rounded-[2rem] overflow-hidden border border-white/10 shadow-2xl rotate-3">
                <img src={teamInstallImg} alt="Team" className="w-full h-80 object-cover" />
              </div>
              {/* Floating Badge */}
              <div className="absolute -bottom-6 -left-6 bg-surface-card p-6 rounded-2xl shadow-2xl border border-surface-border">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-brand/10 flex items-center justify-center text-brand">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-brand uppercase tracking-widest">Guaranteed</div>
                    <div className="text-lg font-bold text-ink-primary">Original Parts</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
