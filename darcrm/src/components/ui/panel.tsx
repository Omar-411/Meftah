import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "./icon";

interface PanelProps {
  icon: string;
  iconClassName?: string;
  title: string;
  trailing?: ReactNode;
  children: ReactNode;
}

/** Dashboard card with an icon + headline-md title row. */
export function Panel({ icon, iconClassName, title, trailing, children }: PanelProps) {
  return (
    <section className="card min-w-0 p-space-lg">
      <div className="mb-space-md flex items-center justify-between gap-space-sm border-b border-outline-variant/30 pb-space-sm">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-container-low">
            <Icon name={icon} className={cn("text-[20px]", iconClassName ?? "text-primary")} />
          </span>
          <h2 className="font-headline-md text-headline-md text-on-surface">{title}</h2>
        </div>
        {trailing}
      </div>
      {children}
    </section>
  );
}
