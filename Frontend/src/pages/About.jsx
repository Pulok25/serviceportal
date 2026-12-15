import { CheckCircle2 } from "lucide-react";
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

export default function About() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-12">
      <div className="space-y-4 max-w-3xl">
        <span className="text-xs font-semibold uppercase tracking-wider text-brand">
          About GenacFix
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-ink-primary">
          Bringing engineering accountability to AC &amp; Generator service in Dhaka
        </h1>
        <p className="text-ink-secondary leading-relaxed">
          GenacFix was built to solve three persistent problems in local after-sales maintenance: misdiagnosis that damages expensive machinery, counterfeit spare parts, and unreliable emergency dispatch.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          "Separate AC & Generator specialist managers",
          "Importer-backed original parts catalog",
          "Digital service history & dual warranties",
        ].map((point) => (
          <div
            key={point}
            className="bg-surface-card rounded-xl border border-surface-border p-4 flex items-start gap-2.5 text-sm font-medium text-ink-primary"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            {point}
          </div>
        ))}
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-bold text-ink-primary">Our Field Engineering Team in Action</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { img: teamBriefingImg, caption: "On-site safety & dispatch briefing" },
            { img: teamInstallImg, caption: "Commercial & industrial installation crew" },
            { img: techMachineryImg, caption: "Piping, cooling & heavy machinery inspection" },
          ].map((item) => (
            <figure
              key={item.caption}
              className="bg-surface-card rounded-2xl border border-surface-border overflow-hidden shadow-sm"
            >
              <img
                src={item.img}
                alt={item.caption}
                loading="lazy"
                decoding="async"
                className="w-full h-48 object-cover"
              />
              <figcaption className="p-3 text-xs font-medium text-ink-secondary">
                {item.caption}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-bold text-ink-primary">Customer Testimonials</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {TESTIMONIALS.map((t) => (
            <blockquote
              key={t.name}
              className="bg-surface-card rounded-2xl border border-surface-border p-6 shadow-sm space-y-3"
            >
              <p className="text-sm text-ink-secondary leading-relaxed">“{t.quote}”</p>
              <footer className="text-xs text-ink-muted">
                <strong className="text-ink-primary">{t.name}</strong> — {t.role}
              </footer>
            </blockquote>
          ))}
        </div>
      </div>
    </div>
  );
}
