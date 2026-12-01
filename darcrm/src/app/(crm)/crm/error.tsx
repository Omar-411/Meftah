"use client";

import { ErrorScreen } from "@/components/ui/error-screen";

/** A CRM page failed: the error shows inside the CRM shell, which keeps working. */
export default function CrmError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen error={error} retry={retry} homeHref="/crm" homeLabel="Retour au tableau de bord" />;
}
