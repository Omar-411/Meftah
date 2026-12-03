export interface City {
  readonly id: string;
  readonly label: string;
  readonly region: string;
  /** Approximate centre of the area, used only to place it on the public map. */
  readonly lat: number;
  readonly lng: number;
  /** Spoken form after "à": "au Kram", "aux Berges du Lac". Defaults to "à {label}". */
  readonly locative?: string;
}

/** Areas the agency works in, most active first. Neighbourhoods (Chotrana, Lac 2, Sidi Daoud…) are stored as the listing's district. */
export const CITIES: readonly City[] = [
  { id: "jardins-de-carthage", label: "Jardins de Carthage", region: "Grand Tunis", lat: 36.865, lng: 10.313, locative: "aux Jardins de Carthage" },
  { id: "aouina", label: "L'Aouina", region: "Grand Tunis", lat: 36.858, lng: 10.233 },
  { id: "ain-zaghouan", label: "Aïn Zaghouan", region: "Grand Tunis", lat: 36.868, lng: 10.278 },
  { id: "la-soukra", label: "La Soukra", region: "Grand Tunis", lat: 36.88, lng: 10.245 },
  { id: "berges-du-lac", label: "Les Berges du Lac", region: "Grand Tunis", lat: 36.833, lng: 10.238, locative: "aux Berges du Lac" },
  { id: "la-marsa", label: "La Marsa", region: "Grand Tunis", lat: 36.8782, lng: 10.3247 },
  { id: "gammarth", label: "Gammarth", region: "Grand Tunis", lat: 36.9217, lng: 10.286 },
  { id: "carthage", label: "Carthage", region: "Grand Tunis", lat: 36.8528, lng: 10.3233 },
  { id: "sidi-bou-said", label: "Sidi Bou Saïd", region: "Grand Tunis", lat: 36.87, lng: 10.341 },
  { id: "le-kram", label: "Le Kram", region: "Grand Tunis", lat: 36.835, lng: 10.317, locative: "au Kram" },
  { id: "ennasr", label: "Ennasr (Ariana)", region: "Grand Tunis", lat: 36.865, lng: 10.159 },
  { id: "ariana", label: "Ariana", region: "Grand Tunis", lat: 36.862, lng: 10.196 },
  { id: "raoued", label: "Raoued", region: "Grand Tunis", lat: 36.919, lng: 10.183 },
  { id: "tunis", label: "Tunis", region: "Grand Tunis", lat: 36.8065, lng: 10.1815 },
  { id: "bizerte", label: "Bizerte", region: "Bizerte", lat: 37.2744, lng: 9.8739 },
  { id: "hammamet", label: "Hammamet", region: "Nabeul", lat: 36.4, lng: 10.6167 },
  { id: "sousse", label: "Sousse", region: "Sahel", lat: 35.8256, lng: 10.6369 },
  { id: "chott-mariem", label: "Chott Mariem", region: "Sahel", lat: 35.9167, lng: 10.5667 },
];

export const GREATER_TUNIS = "Grand Tunis";

/** Areas clients name as one ("la banlieue nord"): picked in one click when taking a prospect's search. */
export interface ZoneGroup {
  readonly id: string;
  readonly label: string;
  readonly cityIds: readonly string[];
}

export const ZONE_GROUPS: readonly ZoneGroup[] = [
  { id: "banlieue-nord", label: "Banlieue nord", cityIds: ["la-marsa", "gammarth", "carthage", "sidi-bou-said", "le-kram"] },
  { id: "lac", label: "Lac et alentours", cityIds: ["berges-du-lac", "aouina", "ain-zaghouan", "jardins-de-carthage"] },
  { id: "ariana", label: "Ariana et Soukra", cityIds: ["ennasr", "ariana", "la-soukra", "raoued"] },
];

export function findCity(id: string): City | undefined {
  return CITIES.find((city) => city.id === id);
}

export function cityLabel(id: string): string {
  return findCity(id)?.label ?? id;
}

/** "à La Marsa", "aux Berges du Lac". */
export function cityPhrase(city: City): string {
  return city.locative ?? `à ${city.label}`;
}
