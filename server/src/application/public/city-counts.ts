import type { PublicListing } from "../../domain/listing/listing";
import type { CityCount, CitySegment } from "../ports";

/** Published listings per area, busiest first, each split by transaction and property type. */
export function countByCity(listings: readonly Pick<PublicListing, "cityId" | "transaction" | "propertyType">[]): CityCount[] {
  const byCity = new Map<string, Map<string, CitySegment>>();
  for (const listing of listings) {
    const segments = byCity.get(listing.cityId) ?? new Map<string, CitySegment>();
    const key = `${listing.transaction}:${listing.propertyType}`;
    const current = segments.get(key);
    segments.set(key, { transaction: listing.transaction, propertyType: listing.propertyType, count: (current?.count ?? 0) + 1 });
    byCity.set(listing.cityId, segments);
  }
  return [...byCity.entries()]
    .map(([cityId, segments]) => {
      const list = [...segments.values()];
      return { cityId, count: list.reduce((sum, segment) => sum + segment.count, 0), segments: list };
    })
    .sort((a, b) => b.count - a.count);
}
