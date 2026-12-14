import Link from "next/link";
import { cn } from "@/lib/cn";
import { ACCENT, type Accent } from "@/components/ui/accent";
import { Icon } from "@/components/ui/icon";

interface StatCardProps {
  icon: string;
  label: string;
  value: string;
  hint?: string;
  href?: string;
  /** Card colour (top strip + icon tile); defaults to the page's module colour. */
  accent?: Accent;
}

export function StatCard({ icon, label, value, hint, href, accent = "module" }: StatCardProps) {
  const colors = ACCENT[accent];
  const body = (
    <div className={cn("card relative h-full overflow-hidden p-space-md", href && "card-hover")}>
      <span aria-hidden className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-r", colors.strip)} />
      <div className="flex items-center justify-between gap-space-sm">
        <span className="font-label-md text-label-md text-on-surface-variant">{label}</span>
        <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", colors.tile)}>
          <Icon name={icon} className="text-[20px]" />
        </span>
      </div>
      <p className="mt-space-sm font-currency-display text-[28px] font-bold leading-none text-on-surface">{value}</p>
      {hint && <p className="mt-1.5 font-label-sm text-label-sm text-on-surface-variant">{hint}</p>}
    </div>
  );
  return href ? (
    <Link href={href} className="block h-full rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-container">
      {body}
    </Link>
  ) : (
    body
  );
}
