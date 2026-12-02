import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#f2f5fb",
          100: "#e3e9f5",
          200: "#c5d1ea",
          300: "#9cb0d9",
          400: "#6d87c2",
          500: "#4a66ab",
          600: "#344e92",
          700: "#283d76",
          800: "#1c2c58",
          900: "#111c3d",
          950: "#0a1128",
        },
        accent: { DEFAULT: "#2457e6", soft: "#e8eefd" },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(17, 28, 61, 0.04), 0 4px 16px rgba(17, 28, 61, 0.06)",
        lift: "0 8px 30px rgba(17, 28, 61, 0.10)",
      },
    },
  },
  plugins: [],
};
export default config;
