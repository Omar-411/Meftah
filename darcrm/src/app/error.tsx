"use client";

import { ErrorScreen } from "@/components/ui/error-screen";

/** A section layout failed (CRM shell, site header): nothing of it can render, so this stands alone. */
export default function RootSegmentError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="min-h-screen bg-surface">
      <ErrorScreen error={error} retry={retry} />
    </main>
  );
}
