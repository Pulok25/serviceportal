const SHAPES = {
  Filters: (
    <>
      <ellipse cx="100" cy="34" rx="36" ry="12" />
      <ellipse cx="100" cy="34" rx="12" ry="4" />
      <path d="M64 34 V92 A36 14 0 0 0 136 92 V34" />
      <path d="M64 50 A36 12 0 0 0 136 50 M64 82 A36 12 0 0 0 136 82" />
      {[-24, -12, 12, 24].map((dx) => (
        <circle key={dx} cx={100 + dx} cy={34} r="1.6" />
      ))}
    </>
  ),
  Belts: (
    <>
      <circle cx="66" cy="66" r="16" />
      <circle cx="140" cy="66" r="24" />
      <path d="M64 42 L138 34 A32 32 0 0 1 138 98 L64 90 A24 24 0 0 1 64 42 Z" />
    </>
  ),
  Batteries: (
    <>
      <rect x="50" y="42" width="100" height="62" rx="4" />
      <rect x="62" y="30" width="16" height="12" rx="2" />
      <rect x="122" y="30" width="16" height="12" rx="2" />
      <path d="M64 62 h12 M124 62 h12 M130 56 v12 M50 82 h100" />
    </>
  ),
  "Lube oil": (
    <>
      <path d="M66 44 h48 l20 18 v42 a4 4 0 0 1 -4 4 h-64 a4 4 0 0 1 -4 -4 v-56 a4 4 0 0 1 4 -4 Z" />
      <rect x="112" y="24" width="18" height="16" rx="2" transform="rotate(42 121 32)" />
      <path d="M98 64 c-9 12 -12 16 -12 21 a12 12 0 0 0 24 0 c0 -5 -3 -9 -12 -21 Z" />
    </>
  ),
  "Fuel system": (
    <>
      <rect x="82" y="20" width="36" height="22" rx="3" />
      <rect x="88" y="42" width="24" height="34" rx="2" />
      <path d="M92 76 h16 l-4 22 h-8 Z M100 98 v12 M118 30 h22 v16 M88 54 h24 M88 64 h24" />
    </>
  ),
  Controls: (
    <>
      <rect x="54" y="24" width="92" height="82" rx="5" />
      <rect x="66" y="36" width="68" height="28" rx="2" />
      <circle cx="74" cy="84" r="7" />
      <circle cx="100" cy="84" r="7" />
      <circle cx="126" cy="84" r="7" />
      <path d="M72 54 l12 -8 12 6 14 -8 12 6" />
    </>
  ),
};

const GENERIC = (
  <>
    <path d="M100 26 L138 46 V86 L100 106 L62 86 V46 Z" />
    <circle cx="100" cy="66" r="17" />
  </>
);

/** Neutral line drawing of a part type. Not a manufacturer photo. */
export default function PartIllustration({ category }) {
  return (
    <figure>
      <div className="rounded-md bg-surface-subtle border border-surface-border">
        <svg
          viewBox="0 0 200 130"
          role="img"
          aria-label={`Illustration of a generic part: ${category || "spare part"}`}
          className="w-full h-36 text-ink-muted"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {SHAPES[category] || GENERIC}
        </svg>
      </div>
      <figcaption className="mt-1.5 text-xs text-ink-muted">Illustrative image</figcaption>
    </figure>
  );
}
