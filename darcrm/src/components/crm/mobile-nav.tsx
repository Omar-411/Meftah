"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/icon";
import { SidebarContent, type ShellProps } from "./sidebar";

/**
 * Below lg the sidebar becomes a drawer opened from the top bar.
 * Rendered in a portal on <body>: the top bar uses backdrop-blur, which would otherwise trap this "fixed" drawer
 * inside the 64px header instead of covering the screen.
 */
export function MobileNav(props: ShellProps) {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  // Close when the screen grows to the desktop layout (the drawer is lg:hidden but would keep the scroll lock).
  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const onChange = () => desktop.matches && setOpen(false);
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label="Ouvrir le menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="flex h-10 w-10 items-center justify-center rounded-xl text-on-surface hover:bg-surface-container-low lg:hidden"
      >
        <Icon name="menu" className="text-[24px]" />
      </button>

      {open &&
        createPortal(
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <button type="button" aria-label="Fermer le menu" tabIndex={-1} className="absolute inset-0 bg-on-surface/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
            <div className="absolute inset-y-0 left-0 flex w-[min(18rem,85vw)] flex-col overflow-hidden shadow-xl">
              <button
                ref={closeRef}
                type="button"
                aria-label="Fermer le menu"
                onClick={() => setOpen(false)}
                className="absolute right-2 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
              >
                <Icon name="close" className="text-[22px]" />
              </button>
              <div className="min-h-0 flex-1">
                <SidebarContent {...props} onNavigate={() => setOpen(false)} />
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
