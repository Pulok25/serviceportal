import { CheckCircle2 } from "lucide-react";
import { SectionHeader } from "../components/ui";
import Reveal from "../components/ui/Reveal";
import teamInstallImg from "../../Assets/team-installation.jpg";
import techMachineryImg from "../../Assets/tech-machinery.jpg";
import teamBriefingImg from "../../Assets/team-briefing.jpg";

const TESTIMONIALS = [
  {
    name: "Tariq Mahmud",
    role: "Apartment Association Secretary, Banani",
    quote:
      "Having the 100 kVA generator diagnosis report and serial-numbered filter replacement on one PDF invoice ended all billing guesswork for our committee.",
  },
  {
    name: "Nusrat Jahan",
    role: "Retail Store Owner, Dhanmondi",
    quote:
      "Our showroom inverter AC tripped during peak afternoon heat. The technician diagnosed the capacitor, we approved the quote online, and it was fixed the same day.",
  },
];

const COMMITMENTS = [
  {
    title: "Specialist managers",
    text: "AC and generator work are run by separate managers with their own technician teams.",
  },
  {
    title: "Original parts",
    text: "Parts come from an importer-backed catalog and are recorded by serial or batch number.",
  },
  {
    title: "Digital service history",
    text: "Reports, quotations, invoices and warranties stay in your portal for every unit.",
  },
];

const PHOTOS = [
  { img: teamBriefingImg, caption: "On-site safety and dispatch briefing" },
  { img: teamInstallImg, caption: "Commercial installation crew" },
  { img: techMachineryImg, caption: "Piping and machinery inspection" },
];

export default function About() {
  return (
    <div className="container-page section-y space-y-20">
      <SectionHeader
        as="h1"
        eyebrow="About GenacFix"
        title="Engineering accountability for AC and generator service"
        description="GenacFix was built to solve three persistent problems in after-sales maintenance: misdiagnosis that damages expensive machinery, counterfeit spare parts, and unreliable emergency dispatch."
        className="!mb-0"
      />

      <section>
        <ul className="grid md:grid-cols-3 border-t border-surface-border">
          {COMMITMENTS.map((c) => (
            <li
              key={c.title}
              className="pt-6 pb-2 md:pr-6 md:pl-6 md:first:pl-0 md:border-l md:first:border-l-0 border-surface-border"
            >
              <CheckCircle2 className="w-4 h-4 text-accent" />
              <h2 className="mt-3 text-base font-semibold text-ink-primary">{c.title}</h2>
              <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{c.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <SectionHeader eyebrow="In the field" title="Our engineering team at work" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PHOTOS.map((item, i) => (
            <Reveal as="figure" delay={i * 0.1} key={item.caption}>
              <div className="overflow-hidden rounded-lg border border-surface-border aspect-[4/3] bg-surface-subtle">
                <img
                  src={item.img}
                  alt={item.caption}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="mt-3 text-xs text-ink-muted">{item.caption}</figcaption>
            </Reveal>
          ))}
        </div>
      </section>

      <section>
        <SectionHeader eyebrow="Customers" title="What our clients say" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {TESTIMONIALS.map((t) => (
            <blockquote
              key={t.name}
              className="bg-surface-card rounded-lg border border-surface-border p-6 sm:p-7 flex flex-col"
            >
              <p className="text-base text-ink-primary leading-relaxed flex-1">“{t.quote}”</p>
              <footer className="mt-6 pt-4 border-t border-surface-border text-sm">
                <span className="block font-semibold text-ink-primary">{t.name}</span>
                <span className="text-ink-muted text-xs">{t.role}</span>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>
    </div>
  );
}
