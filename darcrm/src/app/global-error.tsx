"use client";

import "./globals.css";
import { ErrorScreen } from "@/components/ui/error-screen";

/** Last resort when the root layout itself fails: it replaces the whole document. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-surface font-body-md">
        <title>Erreur · New Bridge Real Estate</title>
        <ErrorScreen error={error} retry={retry} showIcon={false} />
      </body>
    </html>
  );
}
