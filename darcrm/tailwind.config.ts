import type { Config } from "tailwindcss";

// Palette: navy, blue and slate greys on white. Warning (amber) and error (red) stay as semantic signals for the CRM.
type FontSizeEntry = [string, { lineHeight: string; letterSpacing: string; fontWeight: string }];
const typography: Record<string, FontSizeEntry> = {
  "headline-xl": ["32px", { lineHeight: "40px", letterSpacing: "-0.02em", fontWeight: "700" }],
  "headline-xl-mobile": ["26px", { lineHeight: "34px", letterSpacing: "-0.015em", fontWeight: "700" }],
  "headline-lg": ["24px", { lineHeight: "32px", letterSpacing: "-0.015em", fontWeight: "600" }],
  "headline-md": ["20px", { lineHeight: "28px", letterSpacing: "-0.01em", fontWeight: "600" }],
  "headline-sm": ["16px", { lineHeight: "24px", letterSpacing: "0em", fontWeight: "600" }],
  "body-lg": ["15px", { lineHeight: "22px", letterSpacing: "0em", fontWeight: "400" }],
  "body-md": ["14px", { lineHeight: "20px", letterSpacing: "0em", fontWeight: "400" }],
  "body-sm": ["13px", { lineHeight: "18px", letterSpacing: "0.005em", fontWeight: "400" }],
  "label-md": ["12px", { lineHeight: "16px", letterSpacing: "0.01em", fontWeight: "500" }],
  "label-sm": ["11px", { lineHeight: "14px", letterSpacing: "0.03em", fontWeight: "600" }],
  "currency-display": ["18px", { lineHeight: "24px", letterSpacing: "-0.01em", fontWeight: "700" }],
};

// Self-hosted by next/font in app/layout.tsx (no request to Google at page load).
const interStack = ["var(--font-inter)", "system-ui", "sans-serif"];
const fontFamily = {
  ...Object.fromEntries(Object.keys(typography).map((key) => [key, interStack])),
  display: ["var(--font-lora)", "Georgia", "serif"],
};

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // The one blue for anything clickable in the CRM (buttons, toggles, dropdowns, links); everything else stays neutral.
        action: { DEFAULT: "#2457a6", hover: "#1c4688", soft: "#e8eff9", line: "#a9c3ea" },
        // Colour of the CRM module being viewed (set as --module by CrmShell from the sidebar entry); decoration only.
        module: "rgb(var(--module, 23 64 124) / <alpha-value>)",
        surface: "#f8fafc",
        "surface-dim": "#cfd8e5",
        "surface-bright": "#f8fafc",
        "surface-container-lowest": "#ffffff",
        "surface-container-low": "#f1f5f9",
        "surface-container": "#e9eef5",
        "surface-container-high": "#e2e8f0",
        "surface-container-highest": "#d9e1ec",
        "surface-variant": "#dde5f0",
        "surface-tint": "#2457a6",
        "on-surface": "#0f172a",
        "on-surface-variant": "#475569",
        "inverse-surface": "#1e293b",
        "inverse-on-surface": "#eef2f7",
        outline: "#64748b",
        "outline-variant": "#cbd5e1",
        primary: "#0b1f3a",
        "on-primary": "#ffffff",
        "primary-container": "#17407c",
        "on-primary-container": "#a9c3ea",
        "inverse-primary": "#a9c3ea",
        secondary: "#334155",
        "on-secondary": "#ffffff",
        "secondary-container": "#e8eff9",
        "on-secondary-container": "#17407c",
        tertiary: "#503000",
        "on-tertiary": "#ffffff",
        "tertiary-container": "#6f4500",
        "on-tertiary-container": "#ffb043",
        error: "#ba1a1a",
        "on-error": "#ffffff",
        "error-container": "#ffdad6",
        "on-error-container": "#93000a",
        "primary-fixed": "#dbe6f5",
        "primary-fixed-dim": "#a9c3ea",
        "on-primary-fixed": "#0b1f3a",
        "on-primary-fixed-variant": "#17407c",
        "secondary-fixed": "#dbe6f5",
        "secondary-fixed-dim": "#b9c7dc",
        "on-secondary-fixed": "#0b1f3a",
        "on-secondary-fixed-variant": "#17407c",
        "tertiary-fixed": "#ffddb8",
        "tertiary-fixed-dim": "#ffb95f",
        "on-tertiary-fixed": "#2a1700",
        "on-tertiary-fixed-variant": "#653e00",
        background: "#f8fafc",
        "on-background": "#0f172a",
      },
      borderRadius: {
        DEFAULT: "0.25rem",
        lg: "0.5rem",
        xl: "0.75rem",
        full: "9999px",
      },
      spacing: {
        gutter: "1rem",
        "gutter-desktop": "1.5rem",
        margin: "1rem",
        "margin-desktop": "2rem",
        "space-xs": "0.25rem",
        "space-sm": "0.5rem",
        "space-md": "0.75rem",
        "space-lg": "1.25rem",
        "space-xl": "2rem",
      },
      fontFamily,
      fontSize: typography,
    },
  },
  plugins: [],
};

export default config;
