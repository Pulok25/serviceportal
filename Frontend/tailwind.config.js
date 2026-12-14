/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: "#0F2744",
          DEFAULT: "#0B5FFF",
          hover: "#0046CC",
          soft: "rgb(var(--brand-soft) / <alpha-value>)",
        },
        ink: {
          primary: "rgb(var(--text-primary) / <alpha-value>)",
          secondary: "rgb(var(--text-secondary) / <alpha-value>)",
          muted: "rgb(var(--text-muted) / <alpha-value>)",
        },
        pastel: {
          lavender: "rgb(var(--pastel-lavender) / <alpha-value>)",
          mint: "rgb(var(--pastel-mint) / <alpha-value>)",
          rose: "rgb(var(--pastel-rose) / <alpha-value>)",
          amber: "rgb(var(--pastel-amber) / <alpha-value>)",
        },
        surface: {
          canvas: "rgb(var(--bg-canvas) / <alpha-value>)",
          app: "rgb(var(--bg-app) / <alpha-value>)",
          card: "rgb(var(--bg-card) / <alpha-value>)",
          subtle: "rgb(var(--bg-subtle) / <alpha-value>)",
          muted: "rgb(var(--bg-muted) / <alpha-value>)",
          border: "rgb(var(--border-subtle) / <alpha-value>)",
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
        sans: ["Inter", "system-ui", "sans-serif"],
        serif: ['"Instrument Serif"', "Georgia", "serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },
      boxShadow: {
        card: "var(--shadow-card)",
        float: "var(--shadow-float)",
      },
      keyframes: {
        marquee: {
          "0%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-50%)" },
        },
        "marquee-reverse": {
          "0%": { transform: "translateX(-50%)" },
          "100%": { transform: "translateX(0%)" },
        },
      },
      animation: {
        marquee: "marquee 32s linear infinite",
        "marquee-reverse": "marquee-reverse 32s linear infinite",
      },
    },
  },
  plugins: [],
};
