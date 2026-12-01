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

const CITY_RADIUS = 7;
const CLUSTER_RADIUS = 19;

export const CLUSTER_PIN_ID = "cluster:grand-tunis";

const isGreaterTunis = (city: City) => city.region === GREATER_TUNIS;

/** Which view shows a city: the Grand Tunis communes only fit on the zoomed view. */
export function viewForCity(cityId: string): MapViewId {
  const city = findCity(cityId);
  return city && isGreaterTunis(city) ? "grand-tunis" : "region";
}

function cityPin(viewId: MapViewId, city: City, count: number): MapPin {
  const { x, y } = project(viewId, city.lng, city.lat);
  return { id: city.id, kind: "city", label: city.label, count, x, y, radius: CITY_RADIUS };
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

export type LabelAnchor = "start" | "end" | "middle";

export interface PlacedLabel {
  readonly x: number;
  readonly y: number;
  readonly anchor: LabelAnchor;
}

const LABEL_HEIGHT = 20;
const LABEL_PAD = 7;
const CHAR_WIDTH = 6.8;
const MARGIN = 4;

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

export function labelRect(label: PlacedLabel, width: number): Rect {
  const x = label.anchor === "start" ? label.x : label.anchor === "end" ? label.x - width : label.x - width / 2;
  return { x, y: label.y - 14, width, height: LABEL_HEIGHT };
}

export const labelText = (pin: Pick<MapPin, "label" | "count">) => `${pin.label} · ${pin.count}`;

/** Width of the boxed label (text estimate + padding on both sides). */
export const labelWidth = (pin: Pick<MapPin, "label" | "count">) => labelText(pin).length * CHAR_WIDTH + LABEL_PAD * 2;

/** Greedy placement: the first free side among right, left, above, below. Falls back to the right. */
export function placeLabels(pins: readonly MapPin[], reserved: readonly Rect[] = []): Map<string, PlacedLabel> {
  const dots: Rect[] = pins.map((pin) => ({ x: pin.x - pin.radius, y: pin.y - pin.radius, width: pin.radius * 2, height: pin.radius * 2 }));
  const taken: Rect[] = [...reserved, ...dots];
  const placed = new Map<string, PlacedLabel>();

  for (const pin of pins) {
    const width = labelWidth(pin);
    const gap = pin.radius + 6;
    const candidates: PlacedLabel[] = [
      { x: pin.x + gap, y: pin.y + 4, anchor: "start" },
      { x: pin.x - gap, y: pin.y + 4, anchor: "end" },
      { x: pin.x, y: pin.y - gap - 2, anchor: "middle" },
      { x: pin.x, y: pin.y + gap + 12, anchor: "middle" },
      { x: pin.x + gap, y: pin.y - gap, anchor: "start" },
      { x: pin.x - gap, y: pin.y - gap, anchor: "end" },
      { x: pin.x + gap, y: pin.y + gap + 8, anchor: "start" },
      { x: pin.x - gap, y: pin.y + gap + 8, anchor: "end" },
    ];
    const isInside = (rect: Rect) =>
      rect.x >= MARGIN && rect.x + rect.width <= MAP_WIDTH - MARGIN && rect.y >= MARGIN && rect.y + rect.height <= MAP_HEIGHT - MARGIN;
    const isFree = (rect: Rect) => taken.every((other) => !overlaps(rect, other));
    // A label that touches another is better than one that is cut off by the edge of the map.
    const chosen =
      candidates.find((candidate) => isInside(labelRect(candidate, width)) && isFree(labelRect(candidate, width))) ??
      candidates.find((candidate) => isInside(labelRect(candidate, width))) ??
      candidates[0]!;
    placed.set(pin.id, chosen);
    taken.push(labelRect(chosen, width));
  }
  return placed;
}

export const CALLOUT_WIDTH = 132;
export const CALLOUT_HEIGHT = 44;

/** A card next to the selected pin, on whichever side has room. */
/** Picks the side of the pin where the callout hides the fewest other pins; right first, then left, below, above. */
export function calloutRect(pin: Pick<MapPin, "x" | "y" | "radius">, others: readonly Point[] = []): Rect {
  const gap = pin.radius + 12;
  const clampX = (x: number) => Math.min(Math.max(x, MARGIN), MAP_WIDTH - CALLOUT_WIDTH - MARGIN);
  const clampY = (y: number) => Math.min(Math.max(y, MARGIN), MAP_HEIGHT - CALLOUT_HEIGHT - MARGIN);
  const candidates: Rect[] = [
    { x: clampX(pin.x + gap), y: clampY(pin.y - CALLOUT_HEIGHT / 2), width: CALLOUT_WIDTH, height: CALLOUT_HEIGHT },
    { x: clampX(pin.x - gap - CALLOUT_WIDTH), y: clampY(pin.y - CALLOUT_HEIGHT / 2), width: CALLOUT_WIDTH, height: CALLOUT_HEIGHT },
    { x: clampX(pin.x - CALLOUT_WIDTH / 2), y: clampY(pin.y + gap), width: CALLOUT_WIDTH, height: CALLOUT_HEIGHT },
    { x: clampX(pin.x - CALLOUT_WIDTH / 2), y: clampY(pin.y - gap - CALLOUT_HEIGHT), width: CALLOUT_WIDTH, height: CALLOUT_HEIGHT },
  ];
  const coversSelf = (rect: Rect) => pin.x >= rect.x && pin.x <= rect.x + rect.width && pin.y >= rect.y && pin.y <= rect.y + rect.height;
  const hidden = (rect: Rect) =>
    others.filter((other) => other.x > rect.x - 8 && other.x < rect.x + rect.width + 8 && other.y > rect.y - 8 && other.y < rect.y + rect.height + 8).length +
    (coversSelf(rect) ? 100 : 0);

  return candidates.reduce((best, candidate) => (hidden(candidate) < hidden(best) ? candidate : best));
}
