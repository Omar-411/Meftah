import type { Listing } from "../../domain/listing/listing";
import type { MatchCandidate } from "../../domain/matching/matching";
import { cityLabel } from "../../domain/shared/locations";
import type { TransactionType } from "../../domain/listing/catalog";

/** Minimal listing info for lists and links; contains nothing owner-related. */
export interface ListingBrief {
  readonly id: string;
  readonly ref: string;
  readonly title: string;
  readonly price: number;
  readonly transaction: TransactionType;
  readonly cityLabel: string;
  readonly district: string;
  readonly rooms: number;
  readonly builtArea: number;
  readonly photoUrl: string | null;
  readonly photoAlt: string;
  readonly agentId: string;
}

export function toListingBrief(listing: Listing): ListingBrief {
  const cover = listing.photos[0];
  return {
    id: listing.id,
    ref: listing.ref,
    title: listing.title,
    price: listing.price,
    transaction: listing.transaction,
    cityLabel: cityLabel(listing.cityId),
    district: listing.district,
    rooms: listing.rooms,
    builtArea: listing.builtArea,
    photoUrl: cover?.url ?? null,
    photoAlt: cover?.alt ?? listing.title,
    agentId: listing.agentId,
  };
}

/**
 * A listing the call sheet can score in the browser while the agent types: the brief plus the fields
 * matching reads. Still nothing owner-related, and only listings that are on the site.
 */
export interface MatchableListing extends ListingBrief, Omit<MatchCandidate, "id" | "transaction" | "price" | "rooms" | "builtArea"> {
  readonly slug: string;
}

export function toMatchableListing(listing: Listing): MatchableListing {
  return {
    ...toListingBrief(listing),
    slug: listing.slug,
    propertyType: listing.propertyType,
    cityId: listing.cityId,
    status: listing.status,
    visibility: listing.visibility,
    amenityIds: listing.amenityIds,
  };
}
