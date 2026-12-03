import { cn } from "@/lib/cn";

/**
 * The agency's house symbol (cropped from /logo.png), shown next to the agency name in the site header and CRM sidebar.
 * `onDark` uses the white version (cropped from /logo_white.png) for dark backgrounds such as the CRM sidebar.
 */
export function BrandMark({ name, className, onDark = false }: { name: string; className?: string; onDark?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny static asset, no optimisation needed
    <img
      src={onDark ? "/brand/logo-mark-white.png" : "/brand/logo-mark.png"}
      alt=""
      aria-hidden
      title={name}
      width={40}
      height={37}
      className={cn("h-9 w-auto shrink-0 object-contain", className)}
    />
  );
}
