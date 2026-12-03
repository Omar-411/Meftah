import type { StaffRole } from "@/domain/auth/session";

export interface NavItem {
  readonly href: string;
  readonly label: string;
  readonly icon: string;
  readonly adminOnly?: boolean;
}

export const CRM_NAV: readonly NavItem[] = [
  { href: "/crm/aujourdhui", label: "Aujourd'hui", icon: "today" },
  { href: "/crm/demandes", label: "Demandes", icon: "inbox" },
  { href: "/crm", label: "Tableau de bord", icon: "dashboard" },
  { href: "/crm/biens", label: "Biens", icon: "home_work" },
  { href: "/crm/prospects", label: "Prospects", icon: "groups" },
  { href: "/crm/rendez-vous", label: "Rendez-vous", icon: "calendar_month" },
  { href: "/crm/rapprochement", label: "Rapprochement", icon: "join_inner" },
  { href: "/crm/agents", label: "Agents", icon: "badge", adminOnly: true },
  { href: "/crm/utilisateurs", label: "Équipe", icon: "manage_accounts", adminOnly: true },
  { href: "/crm/timestamps", label: "Timestamps", icon: "history", adminOnly: true },
  { href: "/crm/parametres", label: "Paramètres", icon: "settings", adminOnly: true },
];

export const navFor = (role: StaffRole) => CRM_NAV.filter((item) => !item.adminOnly || role === "admin");

/** "/crm" is matched exactly; every other entry also covers its sub-pages. */
export const isNavActive = (href: string, pathname: string) =>
  href === "/crm" ? pathname === "/crm" : pathname === href || pathname.startsWith(`${href}/`);

/** Pages reached from the top bar rather than the sidebar. */
const EXTRA_PAGES: readonly NavItem[] = [
  { href: "/crm/profil", label: "Mon profil", icon: "account_circle" },
  { href: "/crm/notifications", label: "Notifications", icon: "notifications" },
];

/** The nav entry the current page belongs to, used as the top bar title. */
export const currentNavItem = (pathname: string) =>
  EXTRA_PAGES.find((page) => page.href === pathname) ?? CRM_NAV.find((item) => isNavActive(item.href, pathname));

export const SIDEBAR_COOKIE = "crm_sidebar";
