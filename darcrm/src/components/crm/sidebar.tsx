"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ROLE_LABELS, type StaffRole } from "@/domain/auth/session";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/avatar";
import { BrandMark } from "@/components/ui/brand-mark";
import { Icon } from "@/components/ui/icon";
import { isNavActive, navFor } from "./nav";

export interface ShellProps {
  agencyName: string;
  displayName: string;
  role: StaffRole;
  avatarUrl: string;
}

interface SidebarProps extends ShellProps {
  /** Desktop rail mode: icons only, labels shown as tooltips. */
  collapsed?: boolean;
  /** Rendered inside the mobile drawer to close it after navigating. */
  onNavigate?: () => void;
}

export function SidebarContent({ agencyName, displayName, role, avatarUrl, collapsed = false, onNavigate }: SidebarProps) {
  const pathname = usePathname();

  // Shared look for every row; collapsed rows are square and centered.
  const row = cn(
    "flex items-center rounded-xl font-label-md text-label-md transition-colors",
    collapsed ? "mx-auto h-11 w-11 justify-center" : "gap-space-sm px-space-md py-2.5",
  );

  return (
    <div className="flex h-full flex-col bg-surface-container-lowest">
      <Link
        href="/crm"
        onClick={onNavigate}
        title={collapsed ? agencyName : undefined}
        className={cn("flex h-16 items-center gap-2.5 border-b border-outline-variant/30", collapsed ? "justify-center" : "px-space-lg")}
      >
        <BrandMark name={agencyName} />
        {!collapsed && <span className="truncate font-display text-[16px] font-semibold tracking-tight text-primary">{agencyName}</span>}
      </Link>

      <nav aria-label="Navigation CRM" className="flex-1 space-y-1 overflow-y-auto px-space-sm py-space-md">
        {navFor(role).map((item) => {
          const active = isNavActive(item.href, pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              aria-label={collapsed ? item.label : undefined}
              title={collapsed ? item.label : undefined}
              className={cn(
                row,
                active
                  ? "bg-primary-container text-on-primary shadow-sm"
                  : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface",
              )}
            >
              <Icon name={item.icon} className={cn("text-[22px]", active && "[font-variation-settings:'FILL'_1]")} />
              {!collapsed && item.label}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-1 border-t border-outline-variant/30 p-space-sm">
        <Link
          href="/"
          onClick={onNavigate}
          aria-label={collapsed ? "Voir le site public" : undefined}
          title={collapsed ? "Voir le site public" : undefined}
          className={cn(row, "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface")}
        >
          <Icon name="open_in_new" className="text-[20px]" />
          {!collapsed && "Voir le site public"}
        </Link>
        <Link
          href="/crm/profil"
          onClick={onNavigate}
          aria-label="Mon profil"
          title={collapsed ? displayName : undefined}
          className={cn(
            "flex items-center rounded-xl transition-colors hover:bg-surface-container-low",
            collapsed ? "mx-auto h-11 w-11 justify-center" : "gap-space-sm px-space-sm py-1.5",
          )}
        >
          <Avatar name={displayName} url={avatarUrl || undefined} size={collapsed ? 32 : 36} />
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-label-md text-label-md font-semibold text-on-surface">{displayName}</span>
                <span className="block font-label-sm text-label-sm text-on-surface-variant">{ROLE_LABELS[role]}</span>
              </span>
              <Icon name="chevron_right" className="text-[20px] text-outline" />
            </>
          )}
        </Link>
      </div>
    </div>
  );
}
