"use client";

import { usePathname } from "next/navigation";
import { useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/icon";
import { MobileNav } from "./mobile-nav";
import { currentNavItem, NAV_ACCENT_RGB, SIDEBAR_COOKIE } from "./nav";
import { SidebarContent, type ShellProps } from "./sidebar";

interface CrmShellProps {
  shell: ShellProps;
  /** Read from the cookie on the server, so the first paint already has the right width. */
  initialCollapsed: boolean;
  /** Right side of the top bar (notifications, logout); server-rendered. */
  actions: ReactNode;
  children: ReactNode;
}

const ONE_YEAR = 60 * 60 * 24 * 365;

export function CrmShell({ shell, initialCollapsed, actions, children }: CrmShellProps) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const page = currentNavItem(usePathname());

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "expanded"}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
  };

  const moduleStyle = page?.accent ? ({ "--module": NAV_ACCENT_RGB[page.accent] } as CSSProperties) : undefined;

  return (
    <div className="min-h-screen bg-surface" style={moduleStyle}>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden shadow-xl shadow-primary/10 transition-[width] duration-200 ease-out lg:block",
          collapsed ? "w-[76px]" : "w-64",
        )}
      >
        <SidebarContent {...shell} collapsed={collapsed} />
      </aside>

      <div className={cn("transition-[padding] duration-200 ease-out", collapsed ? "lg:pl-[76px]" : "lg:pl-64")}>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-space-sm border-b border-outline-variant/40 bg-surface-container-lowest/85 px-space-md backdrop-blur-md lg:px-gutter-desktop">
          <MobileNav {...shell} />
          <button
            type="button"
            onClick={toggle}
            aria-label={collapsed ? "Déplier le menu" : "Replier le menu"}
            aria-expanded={!collapsed}
            title={collapsed ? "Déplier le menu" : "Replier le menu"}
            className="hidden h-10 w-10 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface lg:flex"
          >
            <Icon name={collapsed ? "left_panel_open" : "left_panel_close"} className="text-[22px]" />
          </button>

          <div className="flex min-w-0 items-center gap-2.5">
            {page && (
              <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-module/10 text-module sm:flex">
                <Icon name={page.icon} className="text-[19px]" />
              </span>
            )}
            <p className="truncate font-headline-sm text-headline-sm text-on-surface">
              {page?.section && <span className="hidden font-normal text-on-surface-variant md:inline">{page.section} / </span>}
              {page?.label ?? "Espace agence"}
            </p>
          </div>

          <div className="ml-auto flex items-center gap-1">{actions}</div>
          {/* Module-coloured underline, fading to the right. */}
          <span aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 bg-gradient-to-r from-module via-module/40 to-transparent" />
        </header>

        <div className="relative isolate">
          {/* Soft wash of the module colour behind the top of the page. */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 bg-gradient-to-b from-module/[0.07] to-transparent" />
          <main className="mx-auto max-w-[1280px] px-space-md py-space-lg lg:px-gutter-desktop">{children}</main>
        </div>
      </div>
    </div>
  );
}
