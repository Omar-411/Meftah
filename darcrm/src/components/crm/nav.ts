import type { StaffRole } from "@/domain/auth/session";

/** Each module gets its own colour, like the app tiles of a classic CRM launcher. Full class strings so Tailwind keeps them. */
export type NavAccent = "sky" | "rose" | "indigo" | "emerald" | "amber" | "violet" | "teal" | "orange" | "slate";

export const NAV_ACCENTS: Record<NavAccent, { tile: string; solid: string }> = {
  sky: { tile: "bg-sky-400/15 text-sky-300", solid: "bg-sky-500 text-white" },
  rose: { tile: "bg-rose-400/15 text-rose-300", solid: "bg-rose-500 text-white" },
  indigo: { tile: "bg-indigo-400/15 text-indigo-300", solid: "bg-indigo-500 text-white" },
  emerald: { tile: "bg-emerald-400/15 text-emerald-300", solid: "bg-emerald-500 text-white" },
  amber: { tile: "bg-amber-400/15 text-amber-300", solid: "bg-amber-500 text-white" },
  violet: { tile: "bg-violet-400/15 text-violet-300", solid: "bg-violet-500 text-white" },
  teal: { tile: "bg-teal-400/15 text-teal-300", solid: "bg-teal-500 text-white" },
  orange: { tile: "bg-orange-400/15 text-orange-300", solid: "bg-orange-500 text-white" },
  slate: { tile: "bg-white/10 text-slate-300", solid: "bg-slate-600 text-white" },
};

/** The same colours as "r g b" (Tailwind 600 shades, readable on white), fed to the `module` colour through --module. */
export const NAV_ACCENT_RGB: Record<NavAccent, string> = {
  sky: "2 132 199",
  rose: "225 29 72",
  indigo: "79 70 229",
  emerald: "5 150 105",
  amber: "217 119 6",
  violet: "124 58 237",
  teal: "13 148 136",
  orange: "234 88 12",
  slate: "71 85 105",
};

export type NavSection = "Mon espace" | "Commercial" | "Administration";

export interface NavItem {
  readonly href: string;
  readonly label: string;
  readonly icon: string;
  readonly section?: NavSection;
  readonly accent?: NavAccent;
  readonly adminOnly?: boolean;
}

export const CRM_NAV: readonly NavItem[] = [
  { href: "/crm", label: "Tableau de bord", icon: "dashboard", section: "Mon espace", accent: "sky" },
  { href: "/crm/aujourdhui", label: "Aujourd'hui", icon: "today", section: "Mon espace", accent: "amber" },
  { href: "/crm/demandes", label: "Demandes", icon: "inbox", section: "Mon espace", accent: "rose" },
  { href: "/crm/biens", label: "Biens", icon: "home_work", section: "Commercial", accent: "emerald" },
  { href: "/crm/prospects", label: "Prospects", icon: "groups", section: "Commercial", accent: "indigo" },
  { href: "/crm/rendez-vous", label: "Rendez-vous", icon: "calendar_month", section: "Commercial", accent: "orange" },
  { href: "/crm/rapprochement", label: "Rapprochement", icon: "join_inner", section: "Commercial", accent: "violet" },
  { href: "/crm/agents", label: "Agents", icon: "badge", section: "Administration", accent: "teal", adminOnly: true },
  { href: "/crm/utilisateurs", label: "Équipe", icon: "manage_accounts", section: "Administration", accent: "sky", adminOnly: true },
  { href: "/crm/timestamps", label: "Timestamps", icon: "history", section: "Administration", accent: "slate", adminOnly: true },
  { href: "/crm/parametres", label: "Paramètres", icon: "settings", section: "Administration", accent: "slate", adminOnly: true },
];

export const navFor = (role: StaffRole) => CRM_NAV.filter((item) => !item.adminOnly || role === "admin");

/** The role's entries grouped by section, in menu order. */
export const navSectionsFor = (role: StaffRole) => {
  const sections: { title: NavSection; items: NavItem[] }[] = [];
  for (const item of navFor(role)) {
    const title = item.section ?? "Mon espace";
    const group = sections.find((section) => section.title === title);
    if (group) group.items.push(item);
    else sections.push({ title, items: [item] });
  }
  return sections;
};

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
