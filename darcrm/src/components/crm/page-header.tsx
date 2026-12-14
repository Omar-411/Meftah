"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { currentNavItem } from "./nav";

/** Page title with the current module's coloured tile (colour comes from --module, set by CrmShell). */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  const page = currentNavItem(usePathname());
  return (
    <div className="mb-space-lg flex flex-wrap items-start justify-between gap-space-md">
      <div className="flex min-w-0 items-start gap-space-md">
        {page && (
          <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-module text-white shadow-lg shadow-module/25 sm:flex">
            <Icon name={page.icon} className="text-[26px] [font-variation-settings:'FILL'_1]" />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="font-display text-[26px] font-semibold leading-tight text-on-surface">{title}</h1>
          {subtitle && <p className="mt-1 font-body-md text-body-md text-on-surface-variant">{subtitle}</p>}
          <span aria-hidden className="mt-2 block h-1 w-10 rounded-full bg-module/70" />
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-space-sm">{actions}</div>}
    </div>
  );
}
