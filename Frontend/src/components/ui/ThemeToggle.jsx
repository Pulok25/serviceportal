import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

const MODES = [
  { key: "light", label: "Light", icon: Sun },
  { key: "dark", label: "Dark", icon: Moon },
  { key: "system", label: "System", icon: Monitor },
];

/**
 * Compact Light / Dark / System theme switcher.
 * Supports `pill` (segmented 3-way) and `icon` (quick light/dark toggle) variants.
 */
export default function ThemeToggle({ variant = "icon", className = "" }) {
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();

  if (variant === "segmented") {
    return (
      <div
        role="group"
        aria-label="Theme mode"
        className={`inline-flex items-center p-0.5 rounded-full bg-surface-subtle border border-surface-border ${className}`}
      >
        {MODES.map((m) => {
          const Icon = m.icon;
          const active = theme === m.key;
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => setTheme(m.key)}
              title={`${m.label} theme`}
              aria-label={`${m.label} theme`}
              aria-pressed={active}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-all ${
                active
                  ? "bg-surface-card text-ink-primary shadow-sm"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{m.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      aria-label={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className={`inline-flex items-center justify-center w-9 h-9 rounded-full border border-surface-border bg-surface-card text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle transition-colors shrink-0 ${className}`}
    >
      {resolvedTheme === "dark" ? (
        <Sun className="w-4 h-4 text-amber-400" />
      ) : (
        <Moon className="w-4 h-4" />
      )}
    </button>
  );
}
