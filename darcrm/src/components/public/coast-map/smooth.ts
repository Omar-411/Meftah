import { MAP_HEIGHT, MAP_WIDTH } from "./geometry";

interface Pt {
  x: number;
  y: number;
}

const TENSION = 0.85;
// The generated land is clipped with a frame 24px outside the viewport: those corners stay sharp (they are off-screen anyway).
const isFramePoint = (p: Pt) => p.x <= -20 || p.y <= -20 || p.x >= MAP_WIDTH + 20 || p.y >= MAP_HEIGHT + 20;
const round = (n: number) => Math.round(n * 10) / 10;

function parseRings(d: string): Pt[][] {
  const rings: Pt[][] = [];
  for (const [, command, args] of d.matchAll(/([MLZ])([^MLZ]*)/gi)) {
    if (command!.toUpperCase() === "Z") continue;
    const [x, y] = args!.split(/[ ,]+/).filter(Boolean).map(Number);
    if (x === undefined || y === undefined) continue;
    if (command!.toUpperCase() === "M") rings.push([]);
    const ring = rings[rings.length - 1];
    const last = ring?.[ring.length - 1];
    if (ring && !(last && last.x === x && last.y === y)) ring.push({ x, y });
  }
  return rings.filter((ring) => ring.length > 2);
}

/**
 * Turns the generated polyline coast (straight segments, visible kinks once zoomed) into a closed
 * Catmull-Rom spline drawn with cubic Béziers, so the shoreline reads as a smooth curve.
 */
export function smoothPath(d: string): string {
  return parseRings(d)
    .map((ring) => {
      const n = ring.length;
      const at = (i: number) => ring[(i + n) % n]!;
      let path = `M${round(ring[0]!.x)},${round(ring[0]!.y)}`;
      for (let i = 0; i < n; i++) {
        const p0 = at(i - 1);
        const p1 = at(i);
        const p2 = at(i + 1);
        const p3 = at(i + 2);
        const c1 = isFramePoint(p1) ? p1 : { x: p1.x + ((p2.x - p0.x) / 6) * TENSION, y: p1.y + ((p2.y - p0.y) / 6) * TENSION };
        const c2 = isFramePoint(p2) ? p2 : { x: p2.x - ((p3.x - p1.x) / 6) * TENSION, y: p2.y - ((p3.y - p1.y) / 6) * TENSION };
        path += `C${round(c1.x)},${round(c1.y)} ${round(c2.x)},${round(c2.y)} ${round(p2.x)},${round(p2.y)}`;
      }
      return `${path}Z`;
    })
    .join("");
}
