"use client";

import { ErrorScreen } from "@/components/ui/error-screen";

/** A public page failed: the error shows between the site header and footer. */
export default function PublicError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen error={error} retry={retry} />;
}
