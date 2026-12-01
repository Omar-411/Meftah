export interface City {
  readonly id: string;
  readonly label: string;
  readonly region: string;
}

/** Areas the agency works in, most active first. Neighbourhoods (Chotrana, Lac 2, Sidi Daoud…) are stored as the listing's district. */
export const CITIES: readonly City[] = [
  { id: "jardins-de-carthage", label: "Jardins de Carthage", region: "Grand Tunis" },
  { id: "aouina", label: "L'Aouina", region: "Grand Tunis" },
  { id: "ain-zaghouan", label: "Aïn Zaghouan", region: "Grand Tunis" },
  { id: "la-soukra", label: "La Soukra", region: "Grand Tunis" },
  { id: "berges-du-lac", label: "Les Berges du Lac", region: "Grand Tunis" },
  { id: "la-marsa", label: "La Marsa", region: "Grand Tunis" },
  { id: "gammarth", label: "Gammarth", region: "Grand Tunis" },
  { id: "carthage", label: "Carthage", region: "Grand Tunis" },
  { id: "sidi-bou-said", label: "Sidi Bou Saïd", region: "Grand Tunis" },
  { id: "le-kram", label: "Le Kram", region: "Grand Tunis" },
  { id: "ennasr", label: "Ennasr (Ariana)", region: "Grand Tunis" },
  { id: "ariana", label: "Ariana", region: "Grand Tunis" },
  { id: "raoued", label: "Raoued", region: "Grand Tunis" },
  { id: "tunis", label: "Tunis", region: "Grand Tunis" },
  { id: "bizerte", label: "Bizerte", region: "Bizerte" },
  { id: "hammamet", label: "Hammamet", region: "Nabeul" },
  { id: "sousse", label: "Sousse", region: "Sahel" },
  { id: "chott-mariem", label: "Chott Mariem", region: "Sahel" },
];

export function findCity(id: string): City | undefined {
  return CITIES.find((city) => city.id === id);
}

export function cityLabel(id: string): string {
  return findCity(id)?.label ?? id;
}
