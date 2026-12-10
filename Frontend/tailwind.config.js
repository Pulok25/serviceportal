/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: "#0F2744",
          DEFAULT: "#0B5FFF",
          hover: "#0046CC",
          soft: "#EEF4FF",
        },
        ink: {
          primary: "#000000",
          secondary: "#6B6B6B",
          muted: "#737373",
        },
        pastel: {
          lavender: "#EFE9FF",
          mint: "#DFF4EC",
          rose: "#FCE8E8",
          amber: "#FEF3C7",
        },
        surface: {
          canvas: "#FFFFFF",
          card: "#FFFFFF",
          subtle: "#F4F4F4",
          muted: "#F5F5F5",
          border: "#E5E5E5",
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
        sans: ["Inter", "system-ui", "sans-serif"],
        serif: ['"Instrument Serif"', "Georgia", "serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },
      boxShadow: {
        float: "0 12px 32px rgba(0, 0, 0, 0.08)",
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
