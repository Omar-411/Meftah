import { formatAmount } from "../shared/format";
import type { SearchCriteria } from "../lead/lead";
import { cityLabel, CITIES } from "../shared/locations";
import { findAmenity, PROPERTY_TYPE_LABELS, roomsLabel } from "../listing/catalog";
import type { Listing } from "../listing/listing";

export interface MatchResult {
  readonly listingId: string;
  readonly score: number;
  /** What fits the search, shown in green. */
  readonly reasons: readonly string[];
  /** What does not, so the agent can tell the client straight away ("+6 % du budget", "sans piscine"). */
  readonly misses: readonly string[];
}

export const MIN_MATCH_SCORE = 50;
/** Score from which a new listing is worth telling the agent about. */
export const ALERT_MATCH_SCORE = 75;
/** A listing the agent can propose as is: the badge turns green and it counts as a "very close" match. */
export const STRONG_MATCH_SCORE = 80;

const WEIGHTS = { type: 25, city: 25, budget: 30, rooms: 10, area: 10, amenity: 8 } as const;
const BUDGET_TOLERANCE = 0.1;

export type MatchCandidate = Pick<Listing, "id" | "transaction" | "propertyType" | "cityId" | "price" | "rooms" | "builtArea" | "status" | "visibility" | "amenityIds">;

const amenityLabel = (id: string) => findAmenity(id)?.label ?? id;

/**
 * Scores a listing against a lead's criteria. Only criteria the lead actually set count, so a lead with
 * a budget and a city is not penalised for having no room preference. Wrong transaction type excludes.
 */
export function scoreListing(criteria: SearchCriteria, listing: MatchCandidate): MatchResult | null {
  if (listing.status !== "available" || listing.visibility !== "published") return null;
  if (listing.transaction !== criteria.transaction) return null;

  let earned = 0;
  let possible = 0;
  const reasons: string[] = [];
  const misses: string[] = [];

  if (criteria.propertyTypes.length > 0) {
    possible += WEIGHTS.type;
    if (criteria.propertyTypes.includes(listing.propertyType)) {
      earned += WEIGHTS.type;
      reasons.push(PROPERTY_TYPE_LABELS[listing.propertyType]);
    } else {
      misses.push(`${PROPERTY_TYPE_LABELS[listing.propertyType]} (autre type)`);
    }
  }

  if (criteria.cityIds.length > 0) {
    possible += WEIGHTS.city;
    if (criteria.cityIds.includes(listing.cityId)) {
      earned += WEIGHTS.city;
      reasons.push(cityLabel(listing.cityId));
    } else {
      misses.push(`Hors zone (${cityLabel(listing.cityId)})`);
    }
  }

  if (criteria.budgetMin !== undefined || criteria.budgetMax !== undefined) {
    possible += WEIGHTS.budget;
    const min = criteria.budgetMin ?? 0;
    const max = criteria.budgetMax ?? Infinity;
    if (listing.price >= min && listing.price <= max) {
      earned += WEIGHTS.budget;
      reasons.push(`Dans le budget (${formatAmount(listing.price)} TND)`);
    } else if (listing.price > max && listing.price <= max * (1 + BUDGET_TOLERANCE)) {
      earned += WEIGHTS.budget / 2;
      reasons.push("Légèrement au-dessus du budget");
      misses.push(`+${Math.max(1, Math.round((listing.price / max - 1) * 100))} % du budget`);
    } else {
      misses.push(listing.price > max ? "Au-dessus du budget" : "Sous le budget");
    }
  }

  if (criteria.minRooms) {
    possible += WEIGHTS.rooms;
    if (listing.rooms >= criteria.minRooms) {
      earned += WEIGHTS.rooms;
      reasons.push(`${roomsLabel(listing.rooms)}`);
    } else {
      misses.push(`${roomsLabel(listing.rooms)} seulement`);
    }
  }

  if (criteria.minArea) {
    possible += WEIGHTS.area;
    if (listing.builtArea >= criteria.minArea) {
      earned += WEIGHTS.area;
      reasons.push(`${listing.builtArea} m²`);
    } else {
      misses.push(`${listing.builtArea} m² seulement`);
    }
  }

  for (const amenityId of criteria.amenityIds ?? []) {
    possible += WEIGHTS.amenity;
    if (listing.amenityIds.includes(amenityId)) {
      earned += WEIGHTS.amenity;
      reasons.push(amenityLabel(amenityId));
    } else {
      misses.push(`Sans ${amenityLabel(amenityId).toLowerCase()}`);
    }
  }

  const score = possible === 0 ? 0 : Math.round((earned / possible) * 100);
  return score >= MIN_MATCH_SCORE ? { listingId: listing.id, score, reasons, misses } : null;
}

export function rankMatches(criteria: SearchCriteria, listings: readonly MatchCandidate[]): MatchResult[] {
  return listings
    .map((listing) => scoreListing(criteria, listing))
    .filter((match): match is MatchResult => match !== null)
    .sort((a, b) => b.score - a.score);
}

export function hasCriteria(criteria: SearchCriteria): boolean {
  return (
    criteria.propertyTypes.length > 0 ||
    criteria.cityIds.length > 0 ||
    criteria.budgetMin !== undefined ||
    criteria.budgetMax !== undefined ||
    Boolean(criteria.minRooms) ||
    Boolean(criteria.minArea) ||
    (criteria.amenityIds?.length ?? 0) > 0
  );
}

export interface WideningSuggestion {
  readonly label: string;
  /** How many more very close listings (STRONG_MATCH_SCORE and up) the search would bring up. */
  readonly gain: number;
  readonly criteria: SearchCriteria;
}

/** Rounds up to a figure an agent would say out loud: 1 035 000 → 1 040 000, 2 875 → 2 900. */
function roundBudget(value: number): number {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(value)) - 2);
  return Math.ceil(value / step) * step;
}

/**
 * Small concessions the agent can propose to the client on the phone, each with the number of extra
 * listings it brings up: a bit more budget, a neighbouring area, one room less, one must-have dropped.
 */
export function wideningSuggestions(criteria: SearchCriteria, listings: readonly MatchCandidate[], limit = 4): WideningSuggestion[] {
  const strong = (candidate: SearchCriteria) => rankMatches(candidate, listings).filter((match) => match.score >= STRONG_MATCH_SCORE).length;
  const base = strong(criteria);
  const options: Array<{ label: string; criteria: SearchCriteria }> = [];

  if (criteria.budgetMax !== undefined) {
    const budgetMax = roundBudget(criteria.budgetMax * 1.15);
    options.push({ label: `Budget à ${formatAmount(budgetMax)} TND`, criteria: { ...criteria, budgetMax } });
  }
  if (criteria.cityIds.length > 0) {
    for (const city of CITIES) {
      if (!criteria.cityIds.includes(city.id)) options.push({ label: `+ ${city.label}`, criteria: { ...criteria, cityIds: [...criteria.cityIds, city.id] } });
    }
  }
  if (criteria.minRooms && criteria.minRooms > 1) {
    options.push({ label: `${roomsLabel(criteria.minRooms - 1)} accepté`, criteria: { ...criteria, minRooms: criteria.minRooms - 1 } });
  }
  for (const amenityId of criteria.amenityIds ?? []) {
    options.push({ label: `Sans ${amenityLabel(amenityId).toLowerCase()}`, criteria: { ...criteria, amenityIds: criteria.amenityIds?.filter((id) => id !== amenityId) } });
  }
  if (criteria.propertyTypes.length > 0 && criteria.propertyTypes.length < Object.keys(PROPERTY_TYPE_LABELS).length) {
    options.push({ label: "Tous types de bien", criteria: { ...criteria, propertyTypes: [] } });
  }

  const scored = options.map((option) => ({ ...option, gain: strong(option.criteria) - base })).filter((option) => option.gain > 0);
  // Several areas would flood the list: keep the two that bring the most.
  const areas = scored.filter((option) => option.label.startsWith("+ ")).sort((a, b) => b.gain - a.gain).slice(0, 2);
  return [...scored.filter((option) => !option.label.startsWith("+ ")), ...areas].sort((a, b) => b.gain - a.gain).slice(0, limit);
}
