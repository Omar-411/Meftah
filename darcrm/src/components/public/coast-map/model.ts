import type { CityCount } from "@/application/ports";
import { CITIES, GREATER_TUNIS, findCity, type City } from "@/domain/shared/locations";
import { MAP_HEIGHT, MAP_VIEWS, MAP_WIDTH, type MapViewId } from "./geometry";

const RAD = Math.PI / 180;
const mercatorY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2));

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Same Mercator maths as scripts/generate-coast-geometry.mjs, so pins land exactly on the drawn coast. */
export function project(viewId: MapViewId, lng: number, lat: number): Point {
  const view = MAP_VIEWS[viewId];
  return {
    x: MAP_WIDTH / 2 + view.scale * (lng - view.centerLng) * RAD,
    y: MAP_HEIGHT / 2 - view.scale * (mercatorY(lat) - mercatorY(view.centerLat)),
  };
}

export interface MapPin {
  readonly id: string;
  readonly kind: "city" | "cluster";
  readonly label: string;
  readonly count: number;
  readonly x: number;
  readonly y: number;
  /** Dot radius, also used to keep labels clear of other dots. */
  readonly radius: number;
}

const CLUSTER_RADIUS = 22;

/** Dots grow gently with the number of listings, so the busy areas stand out at a glance. */
const cityRadius = (count: number) => 7 + Math.min(4, Math.log2(Math.max(count, 1)) * 0.8);

export const CLUSTER_PIN_ID = "cluster:grand-tunis";

const isGreaterTunis = (city: City) => city.region === GREATER_TUNIS;

/** Which view shows a city: the Grand Tunis communes only fit on the zoomed view. */
export function viewForCity(cityId: string): MapViewId {
  const city = findCity(cityId);
  return city && isGreaterTunis(city) ? "grand-tunis" : "region";
}

function cityPin(viewId: MapViewId, city: City, count: number): MapPin {
  const { x, y } = project(viewId, city.lng, city.lat);
  return { id: city.id, kind: "city", label: city.label, count, x, y, radius: cityRadius(count) };
}

/**
 * Region view: the many Grand Tunis communes collapse into one bubble so nothing overlaps; zooming in opens them.
 * Only areas that currently have listings get a pin.
 */
export function buildPins(viewId: MapViewId, counts: readonly CityCount[]): MapPin[] {
  const countByCity = new Map(counts.map((entry) => [entry.cityId, entry.count]));
  const active = CITIES.flatMap((city) => {
    const count = countByCity.get(city.id) ?? 0;
    return count > 0 ? [{ city, count }] : [];
  });

  if (viewId === "grand-tunis") {
    return active.filter(({ city }) => isGreaterTunis(city)).map(({ city, count }) => cityPin(viewId, city, count));
  }

  const elsewhere = active.filter(({ city }) => !isGreaterTunis(city)).map(({ city, count }) => cityPin(viewId, city, count));
  const tunis = active.filter(({ city }) => isGreaterTunis(city));
  if (tunis.length === 0) return elsewhere;

  const points = tunis.map(({ city }) => project(viewId, city.lng, city.lat));
  const cluster: MapPin = {
    id: CLUSTER_PIN_ID,
    kind: "cluster",
    label: GREATER_TUNIS,
    count: tunis.reduce((sum, { count }) => sum + count, 0),
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
    radius: CLUSTER_RADIUS,
  };
  return [cluster, ...elsewhere];
}

/** Where the zoomed view sits on the region view: the zoom animation grows out of this point. */
export const ZOOM_ORIGIN: Point = project("region", MAP_VIEWS["grand-tunis"].centerLng, MAP_VIEWS["grand-tunis"].centerLat);

export const LABEL_HEIGHT = 24;
const NAME_CHAR_WIDTH = 6.9;
const BADGE_CHAR_WIDTH = 6.4;
const MARGIN = 6;

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
const isInside = (rect: Rect) => rect.x >= MARGIN && rect.x + rect.width <= MAP_WIDTH - MARGIN && rect.y >= MARGIN && rect.y + rect.height <= MAP_HEIGHT - MARGIN;

/** What the badge at the end of a label says: the count, or an invitation to zoom for the cluster. */
export const badgeText = (pin: Pick<MapPin, "kind" | "count">) => (pin.kind === "cluster" ? "Explorer" : String(pin.count));
export const badgeWidth = (pin: Pick<MapPin, "kind" | "count">) => badgeText(pin).length * BADGE_CHAR_WIDTH + 12;

/** Pill label: name, then a badge. Widths are estimates for Inter 12px semibold. */
export const labelWidth = (pin: Pick<MapPin, "kind" | "label" | "count">) => 10 + pin.label.length * NAME_CHAR_WIDTH + 6 + badgeWidth(pin) + 4;

export interface PlacedLabel {
  readonly rect: Rect;
  /** No free spot: the label is only shown while its pin is hovered, focused or selected. */
  readonly onDemand: boolean;
}

/**
 * Greedy placement, busiest areas first so they win the best spots: the first free side among right, left,
 * above, below, then the diagonals. A label with no free spot is never drawn over another one.
 */
export function placeLabels(pins: readonly MapPin[], reserved: readonly Rect[] = []): Map<string, PlacedLabel> {
  const dots: Rect[] = pins.map((pin) => ({ x: pin.x - pin.radius - 2, y: pin.y - pin.radius - 2, width: pin.radius * 2 + 4, height: pin.radius * 2 + 4 }));
  const taken: Rect[] = [...reserved, ...dots];
  const placed = new Map<string, PlacedLabel>();
  const order = [...pins].sort((a, b) => Number(b.kind === "cluster") - Number(a.kind === "cluster") || b.count - a.count);

  for (const pin of order) {
    const width = labelWidth(pin);
    const height = LABEL_HEIGHT;
    const gap = pin.radius + 6;
    const at = (x: number, y: number): Rect => ({ x, y, width, height });
    const candidates: Rect[] = [
      at(pin.x + gap, pin.y - height / 2),
      at(pin.x - gap - width, pin.y - height / 2),
      at(pin.x - width / 2, pin.y - gap - height),
      at(pin.x - width / 2, pin.y + gap),
      at(pin.x + gap - 4, pin.y - gap - height + 6),
      at(pin.x - gap - width + 4, pin.y - gap - height + 6),
      at(pin.x + gap - 4, pin.y + gap - 6),
      at(pin.x - gap - width + 4, pin.y + gap - 6),
    ];
    const free = candidates.find((rect) => isInside(rect) && taken.every((other) => !overlaps(rect, other)));
    if (free) {
      placed.set(pin.id, { rect: free, onDemand: false });
      taken.push(free);
    } else {
      placed.set(pin.id, { rect: candidates.find(isInside) ?? candidates[0]!, onDemand: true });
    }
  }
  return placed;
}

export const CALLOUT_WIDTH = 150;
export const CALLOUT_HEIGHT = 52;

/** A card next to the selected pin. Picks the side where it hides the fewest other pins; right first, then left, below, above. */
export function calloutRect(pin: Pick<MapPin, "x" | "y" | "radius">, others: readonly Point[] = []): Rect {
  const gap = pin.radius + 14;
  const clampX = (x: number) => Math.min(Math.max(x, MARGIN), MAP_WIDTH - CALLOUT_WIDTH - MARGIN);
  const clampY = (y: number) => Math.min(Math.max(y, MARGIN), MAP_HEIGHT - CALLOUT_HEIGHT - MARGIN);
  const candidates: Rect[] = [
    { x: clampX(pin.x + gap), y: clampY(pin.y - CALLOUT_HEIGHT / 2), width: CALLOUT_WIDTH, height: CALLOUT_HEIGHT },
    { x: clampX(pin.x - gap - CALLOUT_WIDTH), y: clampY(pin.y - CALLOUT_HEIGHT / 2), width: CALLOUT_WIDTH, height: CALLOUT_HEIGHT },
    { x: clampX(pin.x - CALLOUT_WIDTH / 2), y: clampY(pin.y + gap), width: CALLOUT_WIDTH, height: CALLOUT_HEIGHT },
    { x: clampX(pin.x - CALLOUT_WIDTH / 2), y: clampY(pin.y - gap - CALLOUT_HEIGHT), width: CALLOUT_WIDTH, height: CALLOUT_HEIGHT },
  ];
  const coversSelf = (rect: Rect) => pin.x >= rect.x - 4 && pin.x <= rect.x + rect.width + 4 && pin.y >= rect.y - 4 && pin.y <= rect.y + rect.height + 4;
  const hidden = (rect: Rect) =>
    others.filter((other) => other.x > rect.x - 8 && other.x < rect.x + rect.width + 8 && other.y > rect.y - 8 && other.y < rect.y + rect.height + 8).length +
    (coversSelf(rect) ? 100 : 0);

  return candidates.reduce((best, candidate) => (hidden(candidate) < hidden(best) ? candidate : best));
}

/**
 * The area counts that match the search sentence ("acheter", "un appartement"…), so the map shows the same listings
 * the search would. An area without a breakdown (older server) keeps its total.
 */
export function countsMatching(counts: readonly CityCount[], filter: { transaction: string; propertyType: string }): CityCount[] {
  if (!filter.transaction && !filter.propertyType) return [...counts];
  return counts.map((entry) => {
    if (!entry.segments) return entry;
    const count = entry.segments
      .filter((segment) => (!filter.transaction || segment.transaction === filter.transaction) && (!filter.propertyType || segment.propertyType === filter.propertyType))
      .reduce((sum, segment) => sum + segment.count, 0);
    return { ...entry, count };
  });
}
