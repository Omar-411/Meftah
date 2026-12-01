import type { PublicListing } from "./listing";

export interface LadderRung {
  readonly slug: string;
  readonly price: number;
  readonly rooms: number;
  readonly builtArea: number;
  readonly isCurrent: boolean;
}

/** Where the listing's price falls among its peers, e.g. "2nd cheapest of 9". */
export interface PriceRank {
  readonly position: number;
  readonly side: "cheapest" | "priciest";
  readonly of: number;
}

export interface PriceLadder {
  /** Cheapest first, at most `LADDER_SIZE` rungs, always containing the current listing. */
  readonly rungs: readonly LadderRung[];
  readonly currentIndex: number;
  readonly rank: PriceRank;
}

export const LADDER_SIZE = 6;

type Peer = Pick<PublicListing, "slug" | "price" | "rooms" | "builtArea">;

/**
 * Peers are the published listings with the same city, transaction and property type, so the comparison is fair.
 * Returns null when there is nothing to compare with or the price is hidden.
 */
export function buildPriceLadder(current: Peer, peers: readonly Peer[]): PriceLadder | null {
  if (current.price === null) return null;

  const priced = peers.filter((peer): peer is Peer & { price: number } => peer.price !== null);
  const all = priced.some((peer) => peer.slug === current.slug) ? priced : [...priced, { ...current, price: current.price }];
  if (all.length < 2) return null;

  const sorted = [...all].sort((a, b) => a.price - b.price || a.slug.localeCompare(b.slug));
  const position = sorted.findIndex((peer) => peer.slug === current.slug);
  const start = Math.min(Math.max(position - 2, 0), Math.max(sorted.length - LADDER_SIZE, 0));
  const window = sorted.slice(start, start + LADDER_SIZE);

  return {
    rungs: window.map((peer) => ({ slug: peer.slug, price: peer.price, rooms: peer.rooms, builtArea: peer.builtArea, isCurrent: peer.slug === current.slug })),
    currentIndex: position - start,
    rank: rankOf(position, sorted.length),
  };
}

function rankOf(zeroBasedPosition: number, total: number): PriceRank {
  const fromCheapest = zeroBasedPosition + 1;
  const fromPriciest = total - zeroBasedPosition;
  return fromCheapest <= fromPriciest
    ? { position: fromCheapest, side: "cheapest", of: total }
    : { position: fromPriciest, side: "priciest", of: total };
}
