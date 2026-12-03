import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: { extend: { colors: {
    ink: "#12262B", teal: { DEFAULT: "#0F5C66", dark: "#0A4249", soft: "#E3F0F1" },
    paper: "#F6F8F8", alert: "#B3261E", warn: "#B45309", ok: "#1B6E3C",
  } } },
} satisfies Config;
