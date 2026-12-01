"use client";

import Link from "next/link";
import { useEffect } from "react";

interface Props {
  error: unknown;
  retry: () => void;
  /** Where "back" leads: the CRM home inside the CRM, the site home elsewhere. */
  homeHref?: string;
  homeLabel?: string;
  /** The icon font is not loaded when the root layout itself failed. */
  showIcon?: boolean;
}

/**
 * What every error boundary shows. In production the real message stays on the server (Vercel logs);
 * the reference shown here is the `digest` that identifies the matching log line.
 */
export function ErrorScreen({ error, retry, homeHref = "/", homeLabel = "Retour à l'accueil", showIcon = true }: Props) {
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto flex max-w-lg flex-col items-center px-space-md py-space-xl text-center">
      {showIcon && <span aria-hidden className="material-symbols-outlined text-[48px] text-error">cloud_off</span>}
      <h1 className="mt-space-sm font-display text-[22px] font-semibold text-on-surface">Une erreur est survenue</h1>
      <p className="mt-space-sm font-body-md text-body-md text-on-surface-variant">
        Le serveur n&apos;a pas pu répondre. S&apos;il vient de démarrer, cela peut prendre quelques secondes : réessayez.
      </p>
      <div className="mt-space-lg flex flex-wrap justify-center gap-space-sm">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex h-10 items-center rounded-xl bg-primary-container px-space-lg font-label-md text-label-md font-semibold text-on-primary shadow-sm hover:bg-primary"
        >
          Réessayer
        </button>
        <Link
          href={homeHref}
          className="inline-flex h-10 items-center rounded-xl border border-outline-variant/50 px-space-lg font-label-md text-label-md font-semibold text-on-surface hover:bg-surface-container-low"
        >
          {homeLabel}
        </Link>
      </div>
      {digest && <p className="mt-space-lg font-label-sm text-label-sm text-outline">Référence : {digest}</p>}
    </div>
  );
}
