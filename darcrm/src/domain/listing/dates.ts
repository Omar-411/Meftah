import { addDays, formatShortDateFr, isSameDay, startOfDay } from "../shared/format";

/** A listing published this recently gets a "Nouveau" badge on the public site. */
export const NEW_LISTING_DAYS = 7;

export function isNewListing(publishedAt: string, now: Date): boolean {
  const published = new Date(publishedAt);
  return published <= now && published >= addDays(now, -NEW_LISTING_DAYS);
}

/** "aujourd'hui", "hier", "il y a 5 jours", then the date itself ("le 12 nov. 2026") past a month. */
export function formatSinceFr(iso: string, now: Date): string {
  const date = new Date(iso);
  if (isSameDay(date, now)) return "aujourd'hui";
  if (isSameDay(date, addDays(now, -1))) return "hier";
  const days = Math.round((startOfDay(now).getTime() - startOfDay(date).getTime()) / 86_400_000);
  return days > 1 && days < 30 ? `il y a ${days} jours` : `le ${formatShortDateFr(date)}`;
}

/** How the CRM listings list is ordered. */
export type CrmListingSort = "recent" | "oldest" | "updated";

export const CRM_LISTING_SORT_LABELS: Record<CrmListingSort, string> = {
  recent: "Ajoutés récemment",
  oldest: "Plus anciens d'abord",
  updated: "Modifiés récemment",
};

/** Which listings to keep, by the date they were added. */
export type AddedPeriod = "week" | "month" | "older3m";

export const ADDED_PERIOD_LABELS: Record<AddedPeriod, string> = {
  week: "Ajoutés cette semaine",
  month: "Ajoutés ce mois-ci",
  older3m: "Ajoutés il y a plus de 3 mois",
};

const inPeriod = (createdAt: string, period: AddedPeriod, now: Date): boolean => {
  const created = new Date(createdAt);
  if (period === "week") return created >= addDays(now, -7);
  if (period === "month") return created >= addDays(now, -30);
  return created < addDays(now, -90);
};

interface Dated {
  readonly createdAt: string;
  readonly updatedAt: string;
}

/** Filters by date added, then sorts; ties keep the most recently modified first. */
export function arrangeByDate<T extends Dated>(listings: readonly T[], sort: CrmListingSort, period: AddedPeriod | undefined, now: Date): T[] {
  const kept = period ? listings.filter((listing) => inPeriod(listing.createdAt, period, now)) : [...listings];
  const byUpdated = (a: T, b: T) => b.updatedAt.localeCompare(a.updatedAt);
  const compare: Record<CrmListingSort, (a: T, b: T) => number> = {
    recent: (a, b) => b.createdAt.localeCompare(a.createdAt) || byUpdated(a, b),
    oldest: (a, b) => a.createdAt.localeCompare(b.createdAt) || byUpdated(a, b),
    updated: byUpdated,
  };
  return kept.sort(compare[sort]);
}
