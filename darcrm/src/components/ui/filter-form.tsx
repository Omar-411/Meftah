"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState, useTransition, type FormEvent, type FormHTMLAttributes, type InputEvent } from "react";
import { cn } from "@/lib/cn";

const SEARCH_DEBOUNCE_MS = 400;

interface FilterFormProps extends Omit<FormHTMLAttributes<HTMLFormElement>, "action" | "method" | "onSubmit"> {
  /** Page the filters apply to; defaults to the current one. */
  action?: string;
  /** Text fields apply themselves a moment after typing stops (default). Off: only on submit. */
  live?: boolean;
}

/**
 * A GET filter form that navigates on the client instead of reloading the page: the URL stays the single source of
 * truth (shareable, back button works, plain GET without JavaScript), but the shell, scroll position and focus stay put.
 */
export function FilterForm({ action, live = true, className, children, onInput, ...props }: FilterFormProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  /** Bumped when the URL changes from outside (an "Effacer" link, pagination, back button), to show its values. */
  const [version, setVersion] = useState(0);
  const lastPushed = useRef<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const apply = useCallback(
    (form: HTMLFormElement, mode: "push" | "replace") => {
      window.clearTimeout(timer.current);
      const target = action ?? pathname;
      const params = new URLSearchParams();
      for (const [key, value] of new FormData(form)) {
        if (typeof value === "string" && value.trim() !== "") params.append(key, value);
      }
      const query = params.toString();
      lastPushed.current = `${target}?${query}`;
      const href = query ? `${target}?${query}` : target;
      // Staying on the same page keeps the scroll position; going to another one (home → /annonces) starts at the top.
      startTransition(() => router[mode](href, { scroll: target !== pathname }));
    },
    [action, pathname, router],
  );

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    apply(event.currentTarget, "push");
  };

  const handleInput = (event: InputEvent<HTMLFormElement>) => {
    onInput?.(event);
    const field = event.target;
    if (!live || !(field instanceof HTMLInputElement) || !["text", "search"].includes(field.type)) return;
    const form = event.currentTarget;
    window.clearTimeout(timer.current);
    // replace, not push: one history entry per search, not one per keystroke.
    timer.current = window.setTimeout(() => apply(form, "replace"), SEARCH_DEBOUNCE_MS);
  };

  return (
    <>
      <Suspense fallback={null}>
        <ExternalNavigation lastPushed={lastPushed} onChange={() => setVersion((value) => value + 1)} />
      </Suspense>
      <form
        key={version}
        {...props}
        action={action}
        method="get"
        onSubmit={onSubmit}
        onInput={handleInput}
        aria-busy={pending || undefined}
        data-pending={pending || undefined}
        className={cn("relative", className)}
      >
        {children}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 h-0.5 origin-left bg-primary transition-opacity",
            pending ? "animate-pulse opacity-100" : "opacity-0",
          )}
        />
      </form>
    </>
  );
}

/**
 * Inputs are uncontrolled, so a URL change the form did not make itself would leave stale values on screen:
 * remount the form then. Changes the form made itself are skipped, so typing never loses focus.
 */
function ExternalNavigation({ lastPushed, onChange }: { lastPushed: React.RefObject<string | null>; onChange: () => void }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const current = `${pathname}?${search}`;
  const previous = useRef(current);

  useEffect(() => {
    if (current === previous.current) return;
    previous.current = current;
    if (current !== lastPushed.current) onChange();
  }, [current, lastPushed, onChange]);

  return null;
}
