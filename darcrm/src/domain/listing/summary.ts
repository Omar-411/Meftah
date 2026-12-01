import { PROPERTY_TYPE_PHRASES, roomsLabel } from "./catalog";
import type { PublicListing } from "./listing";

/** The parts of "Une villa S+2 de 50 m² à Hammamet, avec terrasse de 50 m² et vue mer." Wording only, no markup. */
export interface ListingSummary {
  /** Capitalised: "Un", "Une". */
  readonly article: string;
  /** "villa S+2", "terrain". */
  readonly kind: string;
  /** "142 m²", or null when the area is unknown. */
  readonly area: string | null;
  /** At most two, most striking first: "terrasse de 50 m²", "vue mer". */
  readonly highlights: readonly string[];
}

const MAX_HIGHLIGHTS = 2;

export function summarizeListing(listing: Pick<PublicListing, "propertyType" | "rooms" | "builtArea" | "terraceArea" | "amenityIds">): ListingSummary {
  const [article = "un", ...noun] = PROPERTY_TYPE_PHRASES[listing.propertyType].split(" ");
  const has = (amenityId: string) => listing.amenityIds.includes(amenityId);

  const highlights = [
    listing.terraceArea > 0 ? `terrasse de ${listing.terraceArea} m²` : null,
    has("sea-view") ? "vue mer" : null,
    has("pool") ? "piscine" : null,
    has("garden") ? "jardin privatif" : null,
    has("parking") ? "parking" : null,
    has("elevator") ? "ascenseur" : null,
  ].filter((highlight): highlight is string => highlight !== null);

  return {
    article: article.charAt(0).toUpperCase() + article.slice(1),
    kind: listing.rooms > 0 ? `${noun.join(" ")} ${roomsLabel(listing.rooms)}` : noun.join(" "),
    area: listing.builtArea > 0 ? `${listing.builtArea} m²` : null,
    highlights: highlights.slice(0, MAX_HIGHLIGHTS),
  };
}
