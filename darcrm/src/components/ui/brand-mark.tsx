import { cn } from "@/lib/cn";

/** Initials of the agency name ("New Bridge Real Estate" → "NB"), drawn locally so the logo never breaks. */
function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");
  return letters || "•";
}

export function BrandMark({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary-container to-primary font-display text-[14px] font-bold tracking-tight text-on-primary shadow-sm",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
