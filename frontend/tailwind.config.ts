import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  // Without this, `hover:`/`group-hover:` compile to plain `:hover`, which touch
  // browsers (notably iOS Safari) fake on the first tap of any ancestor with a hover
  // style -- the tap only "activates" hover, so a real click/nav needs a second tap.
  // Scoping hover styles to devices that actually support hovering avoids that trap.
  future: {
    hoverOnlyWhenSupported: true,
  },
  theme: {
    extend: {
      colors: {
        flash: {
          bg: "#050505",
          "bg-secondary": "#121212",
          border: "#262626",
          primary: "#F25C05",
          "primary-hover": "#FF7B29",
          "primary-muted": "rgba(242, 92, 5, 0.1)",
          text: "#FFFFFF",
          "text-muted": "#A3A3A3",
          "text-disabled": "#525252",
          accent: "#FF8C00",
        },
      },
      fontFamily: {
        sans: ["var(--font-outfit)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: {
        flash: "0.75rem",
        "flash-lg": "1rem",
        "flash-xl": "1.5rem",
      },
      boxShadow: {
        "flash-card": "0 4px 20px -2px rgba(0, 0, 0, 0.5)",
        "flash-glow": "0 0 15px -3px rgba(242, 92, 5, 0.3)",
      },
      dropShadow: {
        glow: "0 0 12px rgba(242, 92, 5, 0.35)",
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "slide-down": {
          "0%": { opacity: "0", transform: "translateY(-10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "slide-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.4s ease-out forwards",
        "slide-down": "slide-down 0.3s ease-out forwards",
        "slide-up": "slide-up 0.3s ease-out forwards",
      },
    },
  },
  plugins: [],
};

export default config;
