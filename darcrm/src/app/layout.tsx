import type { Metadata } from "next";
import { Inter, Lora } from "next/font/google";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/toaster";
import "./globals.css";

/**
 * Lets a page (and its server actions) wait for a sleeping free-tier backend to wake up, instead of Vercel cutting it
 * off first. 60 s is allowed on every Vercel plan; the API client gives up at 50 s.
 */
export const maxDuration = 60;

/** Origin for absolute links in previews and canonical URLs. On Vercel, Next falls back to the production domain. */
const siteUrl = process.env.SITE_URL?.trim();

export const metadata: Metadata = {
  ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
  title: "New Bridge Real Estate · Immobilier en Tunisie",
  description: "CRM immobilier pour agences et conseillers en Tunisie.",
};

// Fonts are downloaded at build time and served from this site (preloaded, no render-blocking request to Google).
// Tailwind reads them through these CSS variables (tailwind.config.ts).
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const lora = Lora({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-lora", display: "swap" });

/**
 * Material Symbols Outlined with only the FILL axis (465 KB instead of 4 MB for every axis): the app only toggles
 * FILL (sidebar, bell, toasts). To use weight or optical size, download a font with those axes instead.
 * "block" so an icon never shows its ligature name ("home_work") while loading.
 */
const icons = localFont({ src: "./fonts/material-symbols-outlined.woff2", variable: "--font-icons", display: "block", weight: "400", adjustFontFallback: false });

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${lora.variable} ${icons.variable}`}>
      <body className="bg-surface font-body-md text-on-surface antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
