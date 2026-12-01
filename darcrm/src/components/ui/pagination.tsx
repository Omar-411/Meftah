import Link from "next/link";
import { pageCount } from "@/domain/shared/result";
import { cn } from "@/lib/cn";
import { Icon } from "./icon";

interface PaginationProps {
  page: number;
  total: number;
  pageSize: number;
  hrefFor: (page: number) => string;
}

export function Pagination({ page, total, pageSize, hrefFor }: PaginationProps) {
  const pages = pageCount({ total, pageSize });
  if (pages <= 1) return null;

  const numbers = Array.from({ length: pages }, (_, index) => index + 1).filter(
    (value) => value === 1 || value === pages || Math.abs(value - page) <= 1,
  );

  const itemClass = "flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 font-label-md text-label-md transition-colors";
  const idleClass = "border-outline-variant bg-surface-container-lowest text-on-surface shadow-sm hover:border-primary-container/60 hover:bg-secondary-container/60 hover:text-primary-container";

  return (
    <nav aria-label="Pagination" className="mt-space-xl flex items-center justify-center gap-1">
      {page > 1 && (
        <Link href={hrefFor(page - 1)} aria-label="Page précédente" className={cn(itemClass, idleClass)}>
          <Icon name="chevron_left" className="text-[20px]" />
        </Link>
      )}
      {numbers.map((value, index) => (
        <span key={value} className="flex items-center gap-1">
          {index > 0 && value - (numbers[index - 1] ?? 0) > 1 && <span className="px-1 text-outline">…</span>}
          <Link
            href={hrefFor(value)}
            aria-current={value === page ? "page" : undefined}
            className={cn(itemClass, value === page ? "border-primary bg-primary-container font-semibold text-on-primary shadow-sm" : idleClass)}
          >
            {value}
          </Link>
        </span>
      ))}
      {page < pages && (
        <Link href={hrefFor(page + 1)} aria-label="Page suivante" className={cn(itemClass, idleClass)}>
          <Icon name="chevron_right" className="text-[20px]" />
        </Link>
      )}
    </nav>
  );
}
