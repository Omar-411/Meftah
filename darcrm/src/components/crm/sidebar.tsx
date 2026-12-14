"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ROLE_LABELS, type StaffRole } from "@/domain/auth/session";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/avatar";
import { BrandMark } from "@/components/ui/brand-mark";
import { Icon } from "@/components/ui/icon";
import { isNavActive, NAV_ACCENTS, navSectionsFor } from "./nav";

export interface ShellProps {
  agencyName: string;
  displayName: string;
  role: StaffRole;
  avatarUrl: string;
  /** Site requests nobody has handled yet, shown as a badge on "Demandes". */
  requestsToHandle: number;
}

interface SidebarProps extends ShellProps {
  /** Desktop rail mode: icons only, labels shown as tooltips. */
  collapsed?: boolean;
  /** Rendered inside the mobile drawer to close it after navigating. */
  onNavigate?: () => void;
}

export function SidebarContent({ agencyName, displayName, role, avatarUrl, requestsToHandle, collapsed = false, onNavigate }: SidebarProps) {
  const pathname = usePathname();
  const badges: Record<string, number> = { "/crm/demandes": requestsToHandle };

  // Shared look for every row; collapsed rows are square and centered.
  const row = cn(
    "flex items-center rounded-xl font-label-md text-label-md transition-colors",
    collapsed ? "mx-auto h-11 w-11 justify-center" : "gap-3 px-2 py-1.5",
  );

  return (
    // Navy panel (the logo's blues) with slate-gray text; the current page is a light-gray pill.
    <div className="flex h-full flex-col bg-gradient-to-b from-primary to-[#132f57] text-slate-300">
      <Link
        href="/crm"
        onClick={onNavigate}
        title={collapsed ? agencyName : undefined}
        className={cn("flex h-16 shrink-0 items-center gap-2.5 border-b border-white/10", collapsed ? "justify-center" : "px-space-lg")}
      >
        <BrandMark name={agencyName} onDark />
        {!collapsed && <span className="truncate font-display text-[16px] font-semibold tracking-tight text-white">{agencyName}</span>}
      </Link>

      <nav aria-label="Navigation CRM" className="sidebar-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-space-sm py-space-lg">
        {navSectionsFor(role).map((section, index) => (
          <div key={section.title} className={cn(index > 0 && (collapsed ? "mt-space-md border-t border-white/10 pt-space-md" : "mt-space-lg"))}>
            {!collapsed && (
              <p className="mb-space-sm px-space-md text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">{section.title}</p>
            )}
            <ul className="space-y-1.5">
              {section.items.map((item) => {
                const active = isNavActive(item.href, pathname);
                const accent = NAV_ACCENTS[item.accent ?? "slate"];
                const badge = badges[item.href] ?? 0;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        row,
                        active
                          ? "bg-white text-primary shadow-md shadow-black/20"
                          : "text-slate-300 hover:bg-white/[0.07] hover:text-white",
                      )}
                    >
                      <span
                        className={cn(
                          "relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                          active ? accent.solid : accent.tile,
                        )}
                      >
                        <Icon name={item.icon} className={cn("text-[19px]", active && "[font-variation-settings:'FILL'_1]")} />
                        {collapsed && badge > 0 && (
                          <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-error ring-2 ring-primary" />
                        )}
                      </span>
                      {!collapsed && <span className={cn("truncate", active && "font-semibold")}>{item.label}</span>}
                      {!collapsed && badge > 0 && (
                        <span
                          className={cn(
                            "ml-auto flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold",
                            active ? "bg-primary text-white" : "bg-error text-on-error",
                          )}
                        >
                          {badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-1.5 border-t border-white/10 bg-black/15 p-space-sm">
        <Link
          href="/"
          onClick={onNavigate}
          aria-label={collapsed ? "Voir le site public" : undefined}
          title={collapsed ? "Voir le site public" : undefined}
          className={cn(row, "text-slate-400 hover:bg-white/10 hover:text-white")}
        >
          <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", NAV_ACCENTS.slate.tile)}>
            <Icon name="open_in_new" className="text-[18px]" />
          </span>
          {!collapsed && "Voir le site public"}
        </Link>
        <Link
          href="/crm/profil"
          onClick={onNavigate}
          aria-label="Mon profil"
          title={collapsed ? displayName : undefined}
          className={cn(
            "flex items-center rounded-xl transition-colors hover:bg-white/10",
            collapsed ? "mx-auto h-11 w-11 justify-center" : "gap-space-sm px-space-sm py-1.5",
          )}
        >
          <Avatar name={displayName} url={avatarUrl || undefined} size={collapsed ? 32 : 36} />
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-label-md text-label-md font-semibold text-white">{displayName}</span>
                <span className="block font-label-sm text-label-sm text-slate-400">{ROLE_LABELS[role]}</span>
              </span>
              <Icon name="chevron_right" className="text-[20px] text-slate-500" />
            </>
          )}
        </Link>
      </div>
    </div>
  );
}
