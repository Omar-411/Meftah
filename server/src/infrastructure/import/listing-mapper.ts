import type { PropertyType, TransactionType } from "../../domain/listing/catalog";
import { AD_TITLE_MAX_LENGTH, type Listing } from "../../domain/listing/listing";
import { slugify } from "../../domain/shared/format";
import { newId } from "../../domain/shared/id";
import { illustrationPhotos } from "./illustration-photos";

/** The agency's own number, printed in every ad. Never an owner contact. */
const AGENCY_PHONE_DIGITS = "27653947";

/** One spreadsheet row, as text, before any interpretation. */
export interface RawListing {
  /** Where the row came from, e.g. "location.xlsx › Habitation, ligne 12". */
  readonly source: string;
  readonly transaction: TransactionType;
  readonly category: "home" | "office" | "commercial";
  readonly ref: string;
  readonly type: string;
  readonly typology: string;
  readonly location: string;
  readonly furnished: string;
  readonly locationDetails: string;
  readonly description: string;
  readonly price: string;
  readonly contact: string;
  readonly agent: string;
  readonly availability: string;
  readonly remark: string;
  /** Other labelled notes kept verbatim in the internal notes ("Pas de porte : …"). */
  readonly extra: readonly string[];
}

export interface MappingContext {
  readonly agencyId: string;
  readonly agentId: string;
  readonly commissionRate: number;
  readonly now: Date;
  /** Puts the listing on the public site with stand-in photos (see illustration-photos.ts). Otherwise a draft without photos. */
  readonly publish?: boolean;
}

export interface MappedListing {
  readonly listing: Listing;
  readonly warnings: readonly string[];
}

/** NFKC turns the "𝗯𝗼𝗹𝗱" Unicode letters used in Facebook posts back into plain text. */
export function cleanText(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/\*\*/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Lowercase, no accents, single spaces: for keyword matching only. */
export function normalizeKey(value: string): string {
  return cleanText(value)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’`]/g, "'")
    // Keep line breaks: "Chotrana 3\n508 m²" must not read as "3 508 m²".
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .trim();
}

// ---------------------------------------------------------------------------------------------
// Reference

export function normalizeRef(value: string): string | null {
  const ref = cleanText(value).replace(/\s+/g, "").toUpperCase();
  return /^[A-Z0-9][A-Z0-9-]*$/.test(ref) && /\d/.test(ref) ? ref : null;
}

// ---------------------------------------------------------------------------------------------
// Location

export interface ResolvedLocation {
  readonly cityId: string;
  readonly district: string;
}

const AREA_RULES: ReadonlyArray<{ readonly pattern: RegExp; readonly resolve: (match: RegExpMatchArray) => ResolvedLocation }> = [
  { pattern: /jardins? (de |d ?e ?)?l'?aouina/, resolve: () => ({ cityId: "aouina", district: "Jardins de l'Aouina" }) },
  { pattern: /jardins? d ?e ?carthage|\bjdc\b/, resolve: () => ({ cityId: "jardins-de-carthage", district: "Jardins de Carthage" }) },
  { pattern: /cite el wahat/, resolve: () => ({ cityId: "aouina", district: "Cité El Wahat" }) },
  { pattern: /l?'?aouina/, resolve: () => ({ cityId: "aouina", district: "L'Aouina" }) },
  { pattern: /a[iï]n zagh?ou?e?a?n+e? ?(nord|sud)?|\bazn\b/, resolve: (m) => ({ cityId: "ain-zaghouan", district: m[1] ? `Aïn Zaghouan ${m[1] === "nord" ? "Nord" : "Sud"}` : "Aïn Zaghouan" }) },
  { pattern: /nouvelle soukra/, resolve: () => ({ cityId: "la-soukra", district: "Nouvelle Soukra" }) },
  { pattern: /chotrana ?(\d)?/, resolve: (m) => ({ cityId: "la-soukra", district: m[1] ? `Chotrana ${m[1]}` : "Chotrana" }) },
  { pattern: /soukra/, resolve: () => ({ cityId: "la-soukra", district: "La Soukra" }) },
  { pattern: /\blac ?(\d)/, resolve: (m) => ({ cityId: "berges-du-lac", district: `Lac ${m[1]}` }) },
  { pattern: /berges du lac|\blac\b/, resolve: () => ({ cityId: "berges-du-lac", district: "Les Berges du Lac" }) },
  { pattern: /sidi daou?e?d/, resolve: () => ({ cityId: "la-marsa", district: "Sidi Daoud" }) },
  { pattern: /cite+ des juges/, resolve: () => ({ cityId: "la-marsa", district: "Cité des Juges" }) },
  { pattern: /gammarth/, resolve: () => ({ cityId: "gammarth", district: "Gammarth" }) },
  { pattern: /marsa/, resolve: () => ({ cityId: "la-marsa", district: "La Marsa" }) },
  { pattern: /sidi bou sa[iï]d/, resolve: () => ({ cityId: "sidi-bou-said", district: "Sidi Bou Saïd" }) },
  { pattern: /car(th|ht)age ?(salammbo|salambo|amilcar)?/, resolve: (m) => ({ cityId: "carthage", district: m[2] ? `Carthage ${m[2] === "amilcar" ? "Amilcar" : "Salammbô"}` : "Carthage" }) },
  { pattern: /\b(le )?kram\b/, resolve: () => ({ cityId: "le-kram", district: "Le Kram" }) },
  { pattern: /ghazala|ghazela/, resolve: () => ({ cityId: "ariana", district: "Cité El Ghazela" }) },
  { pattern: /nouvelle ariana/, resolve: () => ({ cityId: "ariana", district: "Nouvelle Ariana" }) },
  { pattern: /ennasr|el nasr/, resolve: () => ({ cityId: "ennasr", district: "Ennasr" }) },
  { pattern: /ariana/, resolve: () => ({ cityId: "ariana", district: "Ariana" }) },
  { pattern: /raoued/, resolve: () => ({ cityId: "raoued", district: "Raoued" }) },
  { pattern: /centre urbain/, resolve: () => ({ cityId: "tunis", district: "Centre Urbain Nord" }) },
  { pattern: /montplaisir/, resolve: () => ({ cityId: "tunis", district: "Montplaisir" }) },
  { pattern: /centre ville/, resolve: () => ({ cityId: "tunis", district: "Centre-ville" }) },
  { pattern: /ch?at+ m[ae]riem/, resolve: () => ({ cityId: "chott-mariem", district: "Chott Mariem" }) },
  { pattern: /ras (jbal|jebel)/, resolve: () => ({ cityId: "bizerte", district: "Ras Jebel" }) },
  { pattern: /bizerte/, resolve: () => ({ cityId: "bizerte", district: "Bizerte" }) },
  { pattern: /hammamet/, resolve: () => ({ cityId: "hammamet", district: "Hammamet" }) },
  { pattern: /sousse/, resolve: () => ({ cityId: "sousse", district: "Sousse" }) },
];

function matchArea(text: string): ResolvedLocation | null {
  const key = normalizeKey(text);
  if (!key) return null;
  for (const rule of AREA_RULES) {
    const match = key.match(rule.pattern);
    if (match) return rule.resolve(match);
  }
  return null;
}

/** Tries the location column first, then the free text (description) as a fallback. */
export function resolveLocation(location: string, ...fallbacks: string[]): ResolvedLocation | null {
  for (const text of [location, ...fallbacks]) {
    const resolved = matchArea(text);
    if (resolved) return resolved;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Property type

interface TypeMatch {
  readonly propertyType: PropertyType;
  readonly label: string;
  readonly floor: string;
}

const TYPE_RULES: ReadonlyArray<{ readonly pattern: RegExp } & TypeMatch> = [
  { pattern: /local|\bcom\b|commerc/, propertyType: "commercial", label: "Local commercial", floor: "" },
  { pattern: /bureau/, propertyType: "office", label: "Bureau", floor: "" },
  { pattern: /terrain/, propertyType: "land", label: "Terrain", floor: "" },
  { pattern: /(rdc|rez).*villa/, propertyType: "apartment", label: "RDC de villa", floor: "Rez-de-chaussée de villa" },
  { pattern: /etage.*villa/, propertyType: "apartment", label: "Étage de villa", floor: "Étage de villa" },
  { pattern: /penthouse/, propertyType: "penthouse", label: "Penthouse", floor: "Dernier étage" },
  { pattern: /triplex/, propertyType: "duplex", label: "Triplex", floor: "" },
  { pattern: /duplex/, propertyType: "duplex", label: "Duplex", floor: "" },
  { pattern: /villa|maison/, propertyType: "villa", label: "Villa", floor: "" },
  { pattern: /ap+[ae]?r/, propertyType: "apartment", label: "Appartement", floor: "" },
];

export function resolvePropertyType(raw: Pick<RawListing, "type" | "category" | "description">): TypeMatch & { readonly guessed: boolean } {
  const key = normalizeKey(raw.type);
  if (raw.category === "office" && !/local|com/.test(key)) return { propertyType: "office", label: "Bureau", floor: "", guessed: false };
  if (key === "bureautique") return { propertyType: "office", label: "Bureau", floor: "", guessed: false };
  for (const rule of TYPE_RULES) if (rule.pattern.test(key)) return { ...rule, guessed: false };

  if (raw.category === "commercial") {
    const isOffice = /bureau|espace professionnel/.test(normalizeKey(raw.description));
    return isOffice ? { propertyType: "office", label: "Bureau", floor: "", guessed: false } : { propertyType: "commercial", label: "Local commercial", floor: "", guessed: false };
  }
  const fromDescription = normalizeKey(raw.description);
  for (const rule of TYPE_RULES) if (rule.pattern.test(fromDescription)) return { ...rule, guessed: true };
  return { propertyType: "apartment", label: "Appartement", floor: "", guessed: true };
}

// ---------------------------------------------------------------------------------------------
// Numbers

/** "S+2", "s2", "2s+6", "s+3-s+4" → 2, 2, 6, 3. */
export function parseRooms(...texts: string[]): number | null {
  for (const text of texts) {
    const match = normalizeKey(text).match(/\bs ?\+? ?(\d{1,2})\b|\d?s\+(\d{1,2})/);
    const digits = match?.[1] ?? match?.[2];
    if (digits !== undefined) return Number(digits);
  }
  return null;
}

function toNumber(token: string): number {
  // "340.000" / "1 500" / "1.100.000" are thousands separators; "1,191" / "1.5" are decimals.
  if (/^\d{1,3}([ .]\d{3})+$/.test(token)) return Number(token.replace(/[ .]/g, ""));
  return Number(token.replace(/\s/g, "").replace(",", "."));
}

const AREA_NUMBER = String.raw`(\d{1,3}(?:[ .]\d{3})+|\d{2,5}(?:[.,]\d+)?)`;

/** Surface in m²: "Superficie : 80 m²" wins over any other "NN m2" found in the text. */
export function parseArea(...texts: string[]): number {
  for (const text of texts) {
    const key = normalizeKey(text);
    const labelled = key.match(new RegExp(String.raw`(?:superficie|surface|superf)[^\d\n]{0,30}${AREA_NUMBER}\s*(?:m|metres)`));
    if (labelled?.[1]) return Math.round(toNumber(labelled[1]));
  }
  for (const text of texts) {
    const key = normalizeKey(text);
    for (const match of key.matchAll(new RegExp(String.raw`(?<![\w.,+])${AREA_NUMBER}\s*(?:m²|m2|m ?carre|m\b|metres)`, "g"))) {
      // "Un jardin de 10 m²", "terrasse de 20 m²" are not the living area; "à 300 m du golf" is a distance.
      const before = key.slice(Math.max(0, (match.index ?? 0) - 25), match.index);
      if (/(jardin|terrasse|balcon|cave|cellier|parking|garage)[^\n,.]*$|\ba $/.test(before)) continue;
      const value = Math.round(toNumber(match[1] ?? ""));
      if (value >= 10 && value <= 100_000) return value;
    }
  }
  return 0;
}

export function parseTerraceArea(text: string): number {
  const match = normalizeKey(text).match(/terrasse[^\d\n]{0,20}(\d{1,4})\s*(?:m²|m2|m\b)/);
  return match?.[1] ? Number(match[1]) : 0;
}

export interface ParsedPrice {
  readonly value: number;
  /** Set when the figure is not a plain total (per night, per m², unreadable…), to keep in the notes. */
  readonly note: string | null;
}

const PRICE_RANGE: Record<TransactionType, readonly [number, number]> = {
  rent: [100, 100_000],
  sale: [10_000, 50_000_000],
};

/**
 * A whole number (never the tail of "45m2" or "S+2"), not followed by an area or ordinal unit.
 * Global: the first figure of a cell is sometimes a surface ("45m2 gratuit 1450 dt").
 */
const NUMBER_TOKEN = /(?<![\w.,+])(\d{1,3}(?:[ .]\d{3})+|\d+(?:[.,]\d+)?)(?!\d|[.,]\d)(?!\s*(?:m²|m2|m\b|metres|%|eme|er\b|ere\b))\s*(mdt|md|mille|millions?|malyoun|dt|tnd|dinars?)?/g;

/** Sale prices typed in thousands or millions: "490" / "490MD" = 490 000, "1,191MD" / "14MDT" = millions. */
function scaleSalePrice(value: number): number {
  if (value < 50) return value * 1_000_000;
  if (value < 10_000) return value * 1_000;
  return value;
}

function interpretPrice(text: string, transaction: TransactionType, area: number): ParsedPrice | null {
  const key = normalizeKey(text);
  const match = key.matchAll(NUMBER_TOKEN).next().value;
  if (!match?.[1]) return null;
  let value = toNumber(match[1]);
  const unit = match[2] ?? "";
  if (!Number.isFinite(value) || value <= 0) return null;

  if (/\/ ?nuit|par nuit|nuitee/.test(key)) return { value: 0, note: `Location courte durée : ${cleanText(text)}` };
  // "400 DT/m²", "prix par m²", "m2 de 2900": TND per m², as written (never scaled to thousands).
  if (/\/ ?m(²|2)|par m(²|2)|(^|\s)(le )?m(²|2) (de|a) \d/.test(key)) {
    if (area <= 0) return { value: 0, note: `Prix au m² : ${cleanText(text)}` };
    return { value: Math.round(value * area), note: `Prix calculé : ${cleanText(text).replace(/\s+/g, " ")} × ${area} m²` };
  }

  // Always TND. Tunisian usage counts in thousands: "300", "300 MD", "300 mille", "300 malyoun" = 300 000 TND.
  if (/^(million|malyoun)/.test(unit)) value *= 1_000;
  else if (unit === "md" || unit === "mdt" || unit === "mille") value = transaction === "sale" ? scaleSalePrice(value) : value * 1_000;
  else if (!unit && transaction === "sale") value = scaleSalePrice(value);
  const [min, max] = PRICE_RANGE[transaction];
  if (value < min || value > max) return null;
  return { value: Math.round(value), note: null };
}

/**
 * Prices are typed freely: 1650, "490MDT", "1,191mdt", "340.000 md", "1.5MD", "6 500 DT/m² TTC".
 * "MD" means thousands of dinars except for small decimals ("1,1MDT" = 1.1 million).
 * Falls back to the "Loyer : …" / "Prix : …" line of the description.
 */
export function parsePrice(priceCell: string, description: string, transaction: TransactionType, area: number): ParsedPrice {
  const fromCell = priceCell.trim() ? interpretPrice(priceCell, transaction, area) : null;
  if (fromCell) return fromCell;

  const key = normalizeKey(description);
  const line = key.match(/(?:loyer|prix|tarif)[^\d\n]{0,40}(\d[^\n]{0,40})/);
  const fromDescription = line?.[1] ? interpretPrice(line[1], transaction, area) : null;
  if (fromDescription) return fromDescription;

  const note = priceCell.trim() ? `Prix indiqué (non reconnu) : ${cleanText(priceCell).replace(/\s+/g, " ")}` : "Prix à compléter.";
  return { value: 0, note };
}

// ---------------------------------------------------------------------------------------------
// Owner contact

export interface ParsedContact {
  readonly name: string;
  readonly phone: string;
}

const PHONE = /(?:\+?216[\s.]?)?(\d{2})[\s.]?(\d{3})[\s.]?(\d{3})(?!\d)/g;

/** Only a cell that contains a phone number is treated as an owner contact. The agency's own number is ignored. */
export function parseContact(text: string): ParsedContact | null {
  const clean = cleanText(text);
  const phones = [...clean.matchAll(PHONE)]
    .map((match) => `${match[1]}${match[2]}${match[3]}`)
    .filter((digits) => digits !== AGENCY_PHONE_DIGITS);
  const first = phones[0];
  if (!first) return null;
  const name = clean
    .replace(PHONE, " ")
    .replace(/\b(prop|propri[ée]taire|proprio|t)\b\s*:?/gi, " ")
    .replace(/[:+\-–]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { name: name.length >= 2 && name.length <= 60 ? name : "", phone: `${first.slice(0, 2)} ${first.slice(2, 5)} ${first.slice(5)}` };
}

function isOnlyAgencyContact(text: string): boolean {
  const key = normalizeKey(text);
  return key.length === 0 || (key.replace(/\D/g, "").replace(AGENCY_PHONE_DIGITS, "").length === 0) || /pour le visiter/.test(key);
}

// ---------------------------------------------------------------------------------------------
// Amenities

const AMENITY_RULES: ReadonlyArray<readonly [string, RegExp]> = [
  ["terrace", /terrasse/],
  ["parking", /parking|garage|abri(s)? de voiture/],
  ["elevator", /ascenseur/],
  ["ac", /climati/],
  ["pool", /piscine/],
  ["security", /gardien|gard[ée]e|s[ée]curis|vid[ée]osurveillance|gardiennage/],
  // "Jardins de Carthage" / "Jardin de l'Aouina" are places, not gardens.
  ["garden", /jardin(?!s? ?(de |d ?e ?|d'|l')?(carthage|l'?aouina|aouina))/],
  ["sea-view", /vue (sur (la )?)?mer/],
  ["heating", /chauffage/],
  ["dressing", /dressing/],
  ["intercom", /visiophone|interphone|video ?phone/],
  ["fireplace", /chemin[ée]e/],
];

export function detectAmenities(text: string): string[] {
  const key = normalizeKey(text);
  return AMENITY_RULES.filter(([, pattern]) => pattern.test(key)).map(([id]) => id);
}

// ---------------------------------------------------------------------------------------------
// Row → Listing

function isYes(value: string): boolean {
  return /^(oui|yes|meuble)/.test(normalizeKey(value));
}

function labelled(label: string, value: string): string | null {
  const clean = cleanText(value).replace(/\s+/g, " ");
  return clean ? `${label} : ${clean}` : null;
}

function buildTitle(parts: { label: string; rooms: number | null; propertyType: PropertyType; furnished: boolean; transaction: TransactionType; district: string }): string {
  const showRooms = parts.rooms !== null && parts.propertyType !== "land" && parts.propertyType !== "office" && parts.propertyType !== "commercial";
  const title = [
    parts.label,
    showRooms ? `S+${parts.rooms}` : null,
    parts.furnished ? "meublé" : null,
    parts.transaction === "rent" ? "à louer" : "à vendre",
    parts.district ? `– ${parts.district}` : null,
  ]
    .filter(Boolean)
    .join(" ");
  return title.slice(0, AD_TITLE_MAX_LENGTH);
}

export function mapListing(raw: RawListing, ref: string, context: MappingContext): MappedListing {
  const warnings: string[] = [];
  const description = cleanText(raw.description);
  const allText = [raw.type, raw.typology, raw.locationDetails, description, raw.remark].join("\n");

  const type = resolvePropertyType({ ...raw, description });
  if (type.guessed) warnings.push(`type « ${cleanText(raw.type) || "vide"} » non reconnu, classé ${type.label}`);

  let location = resolveLocation(raw.location, raw.locationDetails, description);
  if (!location) {
    const district = cleanText(raw.location).replace(/\s+/g, " ");
    warnings.push(`emplacement « ${district || "vide"} » non reconnu, classé à Tunis`);
    location = { cityId: "tunis", district: district || "À préciser" };
  }

  const rooms = parseRooms(raw.typology, raw.type, type.propertyType === "office" || type.propertyType === "commercial" || type.propertyType === "land" ? "" : description);
  const builtArea = parseArea(raw.typology, description, raw.locationDetails);
  const price = parsePrice(raw.price, description, raw.transaction, builtArea);
  if (price.value === 0) warnings.push(price.note ?? "prix à compléter");
  if (builtArea === 0 && type.propertyType !== "land") warnings.push("surface à compléter");

  const furnished = isYes(raw.furnished) || /\bmeubl/.test(normalizeKey(raw.type));
  const homeRooms = type.propertyType === "land" || type.propertyType === "office" || type.propertyType === "commercial" ? 0 : (rooms ?? 0);

  const contact = parseContact(raw.contact);
  const details = cleanText(raw.locationDetails).replace(/\s+/g, " ");
  const address = details.length > 0 && details.length <= 80 && !/\d{4,}/.test(details) ? details : "";

  const agent = cleanText(raw.agent).replace(/\s+/g, " ");
  const notes = [
    `Importé depuis ${raw.source}.`,
    agent ? (agent.length <= 40 ? `Agent responsable : ${agent}` : `Note : ${agent}`) : null,
    labelled("Disponibilité", raw.availability),
    labelled("Remarque", raw.remark),
    !contact && !isOnlyAgencyContact(raw.contact) ? labelled("Contact", raw.contact) : null,
    details && !address ? labelled("Emplacement", details) : null,
    price.note,
    ...raw.extra,
  ].filter((line): line is string => Boolean(line));

  const timestamp = context.now.toISOString();
  const title = buildTitle({ label: type.label, rooms, propertyType: type.propertyType, furnished, transaction: raw.transaction, district: location.district });

  const listing: Listing = {
    id: newId("listing"),
    ref,
    slug: `${slugify(title)}-${ref.toLowerCase()}`,
    agencyId: context.agencyId,
    agentId: context.agentId,
    transaction: raw.transaction,
    propertyType: type.propertyType,
    status: "available",
    visibility: context.publish ? "published" : "draft",
    title,
    description,
    price: price.value,
    // No readable price: the site shows "Prix sur demande" instead of 0 TND.
    hidePrice: price.value === 0,
    condoFees: 0,
    titleDeed: "",
    cityId: location.cityId,
    district: location.district,
    address,
    hideExactAddress: true,
    builtArea,
    terraceArea: parseTerraceArea(description),
    rooms: homeRooms,
    bathrooms: homeRooms > 0 ? Math.max(1, Math.ceil(homeRooms / 2)) : 0,
    floorDescription: type.floor,
    furnished: raw.transaction === "rent" && furnished,
    amenityIds: detectAmenities(allText),
    photos: context.publish ? illustrationPhotos({ ref, propertyType: type.propertyType, title, district: location.district }) : [],
    internal: {
      ownerName: contact?.name ?? "",
      ownerPhone: contact?.phone ?? "",
      notes: notes.join("\n"),
      commissionRate: context.commissionRate,
      mandateType: "simple",
      mandateNumber: "",
      mandateExpiry: "",
      keysLocation: "",
    },
    createdAt: timestamp,
    updatedAt: timestamp,
    publishedAt: context.publish ? timestamp : null,
  };
  return { listing, warnings };
}
