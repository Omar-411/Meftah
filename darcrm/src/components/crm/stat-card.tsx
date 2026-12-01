import Link from "next/link";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/icon";

interface StatCardProps {
  icon: string;
  label: string;
  value: string;
  hint?: string;
  href?: string;
}

export function StatCard({ icon, label, value, hint, href }: StatCardProps) {
  const body = (
    <div className={cn("card h-full p-space-md", href && "card-hover")}>
      <div className="flex items-center justify-between gap-space-sm">
        <span className="font-label-md text-label-md text-on-surface-variant">{label}</span>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-fixed text-on-primary-fixed-variant">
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
