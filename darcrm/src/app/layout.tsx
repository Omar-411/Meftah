import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/toaster";
import "./globals.css";

/**
 * Lets a page (and its server actions) wait for a sleeping free-tier backend to wake up, instead of Vercel cutting it
 * off first. 60 s is allowed on every Vercel plan; the API client gives up at 50 s.
 */
export const maxDuration = 60;

export const metadata: Metadata = {
  title: "New Bridge Real Estate · Immobilier en Tunisie",
  description: "CRM immobilier pour agences et conseillers en Tunisie.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Lora:wght@500;600;700&display=swap"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
        />
      </head>
      <body className="bg-surface font-body-md text-on-surface antialiased">{children}
        <Toaster />
      </body>
    </html>
  );
}
