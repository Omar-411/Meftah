import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ACCENT, type Accent } from "./accent";
import { Icon } from "./icon";

interface PanelProps {
  icon: string;
  /** Widget colour: top strip + icon tile. Defaults to the page's module colour. */
  accent?: Accent;
  iconClassName?: string;
  title: string;
  trailing?: ReactNode;
  children: ReactNode;
}

/** Dashboard widget: coloured top strip, tinted icon tile + headline-md title row. */
export function Panel({ icon, accent = "module", iconClassName, title, trailing, children }: PanelProps) {
  const colors = ACCENT[accent];
  return (
    <section className="card relative min-w-0 overflow-hidden p-space-lg">
      <span aria-hidden className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-r", colors.strip)} />
      <div className="mb-space-md flex items-center justify-between gap-space-sm border-b border-outline-variant/30 pb-space-sm">
        <div className="flex items-center gap-2.5">
          <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", colors.tile)}>
            <Icon name={icon} className={cn("text-[20px]", iconClassName)} />
          </span>
          <h2 className="font-headline-md text-headline-md text-on-surface">{title}</h2>
        </div>
        {trailing}
      </div>
      {children}
    </section>
  );
}
