import type { PropertyType } from "../../domain/listing/catalog";
import type { ListingPhoto } from "../../domain/listing/listing";
import { FEATURED_BERGES, FEATURED_GAMMARTH, FEATURED_LA_MARSA, PHOTO_BATHROOM, PHOTO_BEDROOM, PHOTO_KITCHEN, PHOTO_LIVING_ROOM, PHOTO_TERRACE } from "../seed/assets";

/**
 * Stand-in photos so imported listings can go on the site before the agency uploads real ones.
 * Every alt text says "Photo d'illustration": these are NOT pictures of the property.
 * Replace them from the CRM (Biens → Modifier → Photos).
 */

const HOME_POOL: ReadonlyArray<{ url: string; name: string }> = [
  { url: PHOTO_LIVING_ROOM, name: "Salon" },
  { url: FEATURED_LA_MARSA, name: "Séjour" },
  { url: PHOTO_KITCHEN, name: "Cuisine" },
  { url: PHOTO_BEDROOM, name: "Chambre" },
  { url: PHOTO_BATHROOM, name: "Salle de bain" },
  { url: PHOTO_TERRACE, name: "Terrasse" },
  { url: FEATURED_BERGES, name: "Cuisine ouverte" },
  { url: FEATURED_GAMMARTH, name: "Vue" },
];

const HOME_PHOTO_COUNT = 5;

const COVER_STYLE: Partial<Record<PropertyType, { label: string; from: string; to: string; icon: string }>> = {
  land: {
    label: "Terrain",
    from: "#4d7c4a",
    to: "#9bbf7a",
    icon: '<path d="M0 260 Q200 200 400 250 T800 230 V400 H0Z" fill="#ffffff" opacity=".18"/><path d="M0 300 Q250 250 500 290 T800 280 V400 H0Z" fill="#ffffff" opacity=".22"/>',
  },
  office: {
    label: "Bureaux",
    from: "#1f3a5f",
    to: "#4f7aa8",
    icon: '<g fill="#ffffff" opacity=".22"><rect x="300" y="110" width="200" height="190" rx="6"/><rect x="250" y="300" width="300" height="14" rx="4"/></g><g fill="#1f3a5f" opacity=".35"><rect x="325" y="135" width="40" height="40"/><rect x="380" y="135" width="40" height="40"/><rect x="435" y="135" width="40" height="40"/><rect x="325" y="195" width="40" height="40"/><rect x="380" y="195" width="40" height="40"/><rect x="435" y="195" width="40" height="40"/></g>',
  },
  commercial: {
    label: "Local commercial",
    from: "#7a3e1d",
    to: "#c7834a",
    icon: '<g fill="#ffffff" opacity=".22"><path d="M240 110 H560 L540 150 H260Z"/><rect x="260" y="150" width="280" height="150" rx="6"/></g><g fill="#7a3e1d" opacity=".35"><rect x="285" y="175" width="120" height="125"/><rect x="425" y="175" width="90" height="80"/></g>',
  },
};

function escapeXml(text: string): string {
  return text.replace(/[<>&"']/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[char] ?? char);
}

/** A light SVG cover (type + area) for property types the photo pool cannot illustrate. */
function coverDataUrl(style: NonNullable<(typeof COVER_STYLE)[PropertyType]>, place: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${style.from}"/><stop offset="1" stop-color="${style.to}"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/>${style.icon}<text x="400" y="420" text-anchor="middle" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="52" font-weight="600" fill="#ffffff">${escapeXml(style.label)}</text><text x="400" y="475" text-anchor="middle" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="30" fill="#ffffff" opacity=".85">${escapeXml(place)}</text><text x="400" y="560" text-anchor="middle" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="20" fill="#ffffff" opacity=".6">Photo d'illustration</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Same reference → same photos, and neighbouring references start on different pictures. */
function offsetFor(ref: string): number {
  let hash = 0;
  for (const char of ref) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % HOME_POOL.length;
}

export function illustrationPhotos(listing: { ref: string; propertyType: PropertyType; title: string; district: string }): ListingPhoto[] {
  const cover = COVER_STYLE[listing.propertyType];
  const alt = `Photo d'illustration – ${listing.title}`;
  if (cover) {
    return [{ id: `ph_${listing.ref.toLowerCase()}_1`, fileName: "illustration.svg", url: coverDataUrl(cover, listing.district), alt }];
  }
  const offset = offsetFor(listing.ref);
  return Array.from({ length: HOME_PHOTO_COUNT }, (_, index) => {
    const photo = HOME_POOL[(offset + index) % HOME_POOL.length]!;
    return { id: `ph_${listing.ref.toLowerCase()}_${index + 1}`, fileName: `illustration_${photo.name}.jpg`, url: photo.url, alt };
  });
}
