import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#10c674",
          50:  "#f0fdf7",
          100: "#dcfcee",
          200: "#bbf7dc",
          300: "#86efbd",
          400: "#4ade96",
          500: "#10c674",
          600: "#059956",
          700: "#047a45",
          800: "#065e37",
          900: "#064d2e",
        },
      },
      fontFamily: {
        display: ["var(--font-syne)", "system-ui", "sans-serif"],
        body:    ["var(--font-dm-sans)", "system-ui", "sans-serif"],
        mono:    ["var(--font-jetbrains-mono)", "monospace"],
      },
      animation: {
        "fade-in":    "fadeIn 0.3s ease forwards",
        "slide-up":   "slideUp 0.4s ease forwards",
        "slide-in-r": "slideInRight 0.3s ease forwards",
        "pulse-slow": "pulse 3s ease-in-out infinite",
        "shimmer":    "shimmer 1.5s infinite",
        "ticker":     "ticker 20s linear infinite",
      },
      keyframes: {
        fadeIn:       { from: { opacity: "0" },                                   to: { opacity: "1" } },
        slideUp:      { from: { opacity: "0", transform: "translateY(16px)" },    to: { opacity: "1", transform: "translateY(0)" } },
        slideInRight: { from: { opacity: "0", transform: "translateX(16px)" },    to: { opacity: "1", transform: "translateX(0)" } },
        shimmer:      { "0%": { backgroundPosition: "-200% 0" },                  "100%": { backgroundPosition: "200% 0" } },
        ticker:       { "0%": { transform: "translateX(0)" },                     "100%": { transform: "translateX(-50%)" } },
      },
    },
  },
  plugins: [],
};
export default config;

