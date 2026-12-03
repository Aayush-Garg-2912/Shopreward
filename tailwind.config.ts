import type { Config } from "tailwindcss";

export default {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        brand: {
          50: "#fff8eb",
          100: "#fdeec8",
          200: "#fbdc8d",
          300: "#f8c34c",
          400: "#f5a81e",
          500: "#ea8a0c",
          600: "#ce6906",
          700: "#a34808",
          800: "#83380e",
          900: "#6d2f10",
        },
        navy: {
          800: "#0f172a",
          900: "#090d16",
        }
      },
      animation: {
        "spin-slow": "spin 8s linear infinite",
        "pulse-glow": "pulseGlow 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },
      keyframes: {
        pulseGlow: {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.85", transform: "scale(1.03)" },
        }
      }
    },
  },
  plugins: [],
} satisfies Config;
