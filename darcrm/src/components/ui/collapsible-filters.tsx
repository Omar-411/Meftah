"use client";

import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "./icon";

interface Props {
  /** How many filters are set, shown on the phone button so a folded panel never hides an active filter. */
  activeCount: number;
  label?: string;
  children: ReactNode;
  className?: string;
}

/**
 * Filters fold behind one button on phones, so results come first; from the md breakpoint up they are always shown.
 * Without JavaScript the panel is simply closed on phones and the results still show.
 */
export function CollapsibleFilters({ activeCount, label = "Filtres", children, className }: Props) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={id}
        className="card flex w-full items-center gap-space-sm px-space-md py-2.5 font-label-md text-label-md font-semibold text-on-surface md:hidden"
      >
        <Icon name="tune" className="text-[20px] text-primary" />
        {label}
        {activeCount > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-container px-1.5 text-[11px] font-bold text-on-primary">{activeCount}</span>
        )}
        <Icon name="expand_more" className={cn("ml-auto text-[22px] text-on-surface-variant transition-transform", open && "rotate-180")} />
      </button>
      <div id={id} className={cn(open ? "mt-space-sm block" : "hidden", "md:mt-0 md:block")}>
        {children}
      </div>
    </div>
  );
}
