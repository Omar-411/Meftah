import { AMENITIES, PROPERTY_TYPE_LABELS, roomsLabel, type PropertyType, type TransactionType } from "../listing/catalog";
import { formatAmount, formatAmountCompact } from "../shared/format";
import { CITIES, cityLabel, ZONE_GROUPS } from "../shared/locations";
import { LEAD_FINANCINGS, LEAD_TIMELINES, type LeadFinancing, type LeadTimeline, type SearchCriteria } from "./lead";

/** What the agent captures about a search during a call: criteria plus how serious the client is. */
export interface LeadSearch {
  readonly criteria: SearchCriteria;
  readonly timeline: LeadTimeline | null;
  readonly financing: LeadFinancing | null;
  readonly matchAlerts: boolean;
}

const PROPERTY_TYPES = Object.keys(PROPERTY_TYPE_LABELS) as PropertyType[];
const CITY_IDS = new Set(CITIES.map((city) => city.id));
const AMENITY_IDS = new Set(AMENITIES.map((amenity) => amenity.id));

const positive = (value: unknown): number | undefined => {
  const number = typeof value === "string" ? Number(value.replace(/\s/g, "")) : value;
  return typeof number === "number" && Number.isFinite(number) && number > 0 ? Math.round(number) : undefined;
};
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);

/** Keeps only known values from what a form sent: unknown types, cities or amenities are dropped, a min above the max is cleared. */
export function normalizeCriteria(raw: unknown): SearchCriteria {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const transaction: TransactionType = input.transaction === "rent" ? "rent" : "sale";
  const budgetMax = positive(input.budgetMax);
  let budgetMin = positive(input.budgetMin);
  if (budgetMin !== undefined && budgetMax !== undefined && budgetMin > budgetMax) budgetMin = undefined;
  const minRooms = positive(input.minRooms);
  return {
    transaction,
    propertyTypes: [...new Set(strings(input.propertyTypes))].filter((type): type is PropertyType => PROPERTY_TYPES.includes(type as PropertyType)),
    cityIds: [...new Set(strings(input.cityIds))].filter((id) => CITY_IDS.has(id)),
    budgetMin,
    budgetMax,
    minRooms: minRooms === undefined ? undefined : Math.min(minRooms, 5),
    minArea: positive(input.minArea),
    amenityIds: [...new Set(strings(input.amenityIds))].filter((id) => AMENITY_IDS.has(id)),
  };
}

export function normalizeLeadSearch(raw: unknown): LeadSearch {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    criteria: normalizeCriteria(input.criteria),
    timeline: LEAD_TIMELINES.find((value) => value === input.timeline) ?? null,
    financing: LEAD_FINANCINGS.find((value) => value === input.financing) ?? null,
    matchAlerts: input.matchAlerts !== false,
  };
}

/** "800k", "1.2 M", but rents stay exact: "1 500", not "2k". */
export function formatBudget(value: number): string {
  return value >= 10_000 ? formatAmountCompact(value) : formatAmount(value);
}

/** "villa" for "Villa / Maison", as said in a sentence. */
export function typeWord(type: PropertyType): string {
  return PROPERTY_TYPE_LABELS[type].replace(/ \/.*$/, "").toLowerCase();
}

/** One line for the top of the match list: "Achat · villa ou duplex · S+3 min. · La Marsa, Gammarth · 650k – 900k TND". */
export function describeCriteria(criteria: SearchCriteria): string {
  const types = criteria.propertyTypes.map(typeWord).join(" ou ");
  const unit = criteria.transaction === "rent" ? " TND/mois" : " TND";
  const budget =
    criteria.budgetMax !== undefined
      ? `${criteria.budgetMin !== undefined ? `${formatBudget(criteria.budgetMin)} – ` : "≤ "}${formatBudget(criteria.budgetMax)}${unit}`
      : criteria.budgetMin !== undefined
        ? `≥ ${formatBudget(criteria.budgetMin)}${unit}`
        : "";
  return [
    criteria.transaction === "rent" ? "Location" : "Achat",
    types,
    criteria.minRooms ? `${roomsLabel(criteria.minRooms)} min.` : "",
    criteria.minArea ? `${criteria.minArea} m² min.` : "",
    criteria.cityIds.length > 0 ? criteria.cityIds.map(cityLabel).join(", ") : "toutes zones",
    budget,
  ]
    .filter(Boolean)
    .join(" · ");
}

// ---------------------------------------------------------------------------
// Quick entry: the agent types what the client says, the form fills itself.
// ---------------------------------------------------------------------------

/** What a quick-entry sentence mentioned. Missing keys were not mentioned and leave the form as it is. */
export interface QuickEntry {
  transaction?: TransactionType;
  propertyTypes?: PropertyType[];
  cityIds?: string[];
  budgetMin?: number;
  budgetMax?: number;
  minRooms?: number;
  minArea?: number;
  amenityIds?: string[];
  timeline?: LeadTimeline;
  financing?: LeadFinancing;
}

const fold = (text: string) =>
  ` ${text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’']/g, " ")
    .replace(/[^a-z0-9+.,²/ ]/g, " ")
    // A comma or full stop that ends a phrase ("900 mille, piscine") separates words; "1,2" and "900.000" stay numbers.
    .replace(/[.,](?!\d)/g, " ")
    .replace(/\s+/g, " ")} `;

const TYPE_WORDS: ReadonlyArray<[PropertyType, RegExp]> = [
  ["apartment", / (appartements?|apparts?|appt|studios?) /],
  ["villa", / (villas?|maisons?) /],
  ["duplex", / duplex /],
  ["penthouse", / (penthouses?|triplex) /],
  ["land", / (terrains?|lots?) /],
  ["office", / (bureaux|bureau|plateaux?) /],
  ["commercial", / (locaux|local|commerces?|commercial|boutiques?|magasins?|showroom) /],
];

const AMENITY_WORDS: ReadonlyArray<[string, RegExp]> = [
  ["pool", / piscines? /],
  ["sea-view", / (vue (sur )?(la )?mer|bord de mer|pieds dans l eau) /],
  ["garden", / jardins? /],
  ["parking", / (parkings?|garages?) /],
  ["elevator", / ascenseurs? /],
  ["terrace", / terrasses? /],
  ["ac", / (clim|climatisation|climatise) /],
  ["heating", / chauffage /],
  ["security", / (gardien|gardiennage|securise|securite|residence fermee) /],
  ["fireplace", / cheminee /],
  ["dressing", / dressing /],
];

/** Spoken names of each area, longest first so "jardins de carthage" is not read as "carthage". */
const CITY_WORDS: ReadonlyArray<[string, string]> = ([
  ...CITIES.map((city): [string, string] => [fold(city.label.replace(/\s*\(.*\)/, "")).trim().replace(/^(la|le|les|l) /, ""), city.id]),
  ["lac", "berges-du-lac"],
  ["menzah", "ariana"],
  ["sidi bou", "sidi-bou-said"],
] as Array<[string, string]>).sort((a, b) => b[0].length - a[0].length);

/** Reads "800 mille", "1,2 million", "650k", "2 500 dt", "900.000" as a number of dinars. */
const AMOUNT = /(\d{1,3}(?:[ .]\d{3})+|\d+(?:[.,]\d+)?) ?(millions?|million|md|m|mille|milles|k|dt|tnd|dinars?)?(?= |$)/g;

function amountValue(digits: string, unit: string | undefined): number {
  const grouped = /^\d{1,3}([ .]\d{3})+$/.test(digits);
  const value = grouped ? Number(digits.replace(/[ .]/g, "")) : Number(digits.replace(",", "."));
  if (!unit) return value;
  if (/^(m|md|millions?)$/.test(unit)) return value * 1_000_000;
  if (/^(k|milles?)$/.test(unit)) return value * 1_000;
  return value;
}

interface Amount {
  readonly value: number;
  readonly hasUnit: boolean;
  readonly index: number;
  readonly unit?: string;
}

/** Amounts in the text: a number needs a unit or 4+ digits, so "2 enfants" or "dans 3 mois" are not budgets. */
function amountsIn(text: string): Amount[] {
  const found: Amount[] = [];
  for (const match of text.matchAll(AMOUNT)) {
    const digits = match[1] ?? "";
    const unit = match[2];
    const plainDigits = digits.replace(/[ .,]/g, "");
    if (!unit && plainDigits.length < 4) continue;
    found.push({ value: Math.round(amountValue(digits, unit)), hasUnit: Boolean(unit), index: match.index ?? 0, unit });
  }
  return found;
}

export function parseQuickEntry(text: string): QuickEntry {
  let rest = fold(text);
  const result: QuickEntry = {};
  if (!rest.trim()) return result;

  if (/ (louer|location|loyer|a louer|par mois|\/mois|mensuel) /.test(rest)) result.transaction = "rent";
  else if (/ (acheter|achat|acquerir|achete|a vendre|vente|investir) /.test(rest)) result.transaction = "sale";

  const types = TYPE_WORDS.filter(([, pattern]) => pattern.test(rest)).map(([type]) => type);
  if (types.length > 0) result.propertyTypes = types;

  // Areas in the order the client said them (removing a found name never reorders what follows).
  const cities = new Map<string, number>();
  const addCity = (id: string, at: number) => !cities.has(id) && cities.set(id, at);
  for (const group of ZONE_GROUPS) {
    const words = fold(group.label).trim();
    if (rest.includes(` ${words} `)) {
      const at = rest.indexOf(` ${words} `);
      group.cityIds.forEach((id, index) => addCity(id, at + index / 100));
      rest = rest.replace(` ${words} `, " ");
    }
  }
  for (const [words, id] of CITY_WORDS) {
    if (rest.includes(` ${words} `)) {
      addCity(id, rest.indexOf(` ${words} `));
      rest = rest.replace(` ${words} `, " ");
    }
  }
  if (cities.size > 0) result.cityIds = [...cities.entries()].sort((a, b) => a[1] - b[1]).map(([id]) => id);

  const rooms = rest.match(/ s ?\+ ?(\d)/);
  if (rooms) {
    result.minRooms = Math.min(5, Number(rooms[1]));
    rest = rest.replace(rooms[0], " ");
  } else {
    const chambers = rest.match(/ (\d) chambres? /);
    if (chambers) {
      result.minRooms = Math.min(5, Number(chambers[1]));
      rest = rest.replace(chambers[0], " ");
    }
  }

  const area = rest.match(/ (\d{2,5}) ?(m2|m²|metres? carres?) /);
  if (area) {
    result.minArea = Number(area[1]);
    rest = rest.replace(area[0], " ");
  }

  const months = rest.match(/ (dans|d ici|sous|avant) (\d{1,2}) mois /);
  if (months) rest = rest.replace(months[0], " ");

  const [amount] = amountsIn(rest);
  const range = rest.match(/ (entre|de) ([\d .,]+?) ?(millions?|md|m|mille|milles|k|dt|tnd)? (et|a) ([\d .,]+?) ?(millions?|md|m|mille|milles|k|dt|tnd)? /);
  if (range) {
    const upperUnit = range[6] ?? range[3];
    const lower = amountValue((range[2] ?? "").trim(), range[3] ?? upperUnit);
    const upper = amountValue((range[5] ?? "").trim(), upperUnit);
    if (lower > 0 && upper >= lower && upper >= 300) {
      result.budgetMin = Math.round(lower);
      result.budgetMax = Math.round(upper);
    }
  } else if (amount) {
    const before = rest.slice(Math.max(0, amount.index - 16), amount.index);
    if (/(a partir de|minimum|min|plus de|au moins) ?$/.test(before.trim())) result.budgetMin = amount.value;
    else result.budgetMax = amount.value;
  } else {
    // "budget 800" said for a purchase means 800 000 dinars; for a rent it is the monthly amount.
    const spoken = rest.match(/ (budget|max|maximum|jusqu a|moins de|pas plus de) (\d{2,3}) /);
    if (spoken) result.budgetMax = Number(spoken[2]) * (result.transaction === "rent" ? 1 : 1000);
  }

  const amenities = AMENITY_WORDS.filter(([, pattern]) => pattern.test(rest)).map(([id]) => id);
  if (amenities.length > 0) result.amenityIds = amenities;

  if (/ (pas presse|pas urgent|prend son temps|aucune urgence|l annee prochaine) /.test(rest)) result.timeline = "later";
  else if (/ (urgent|urgence|vite|immediat|immediatement|tout de suite|rapidement|asap|cette semaine|ce mois) /.test(rest)) result.timeline = "now";
  else if (months) result.timeline = Number(months[2]) <= 3 ? "within_3_months" : "later";

  if (/ (comptant|cash|cache) /.test(rest)) result.financing = "cash";
  else if (/ (doit vendre|vendre d abord|vendre avant|apres la vente) /.test(rest)) result.financing = "must_sell";
  else if (/ credit (accorde|ok|obtenu|valide|approuve) /.test(rest)) result.financing = "loan_approved";
  else if (/ (credit|pret|banque) /.test(rest)) result.financing = "loan_pending";

  return result;
}

/** Applies what a quick-entry sentence mentioned on top of the current search; anything it did not mention stays. */
export function applyQuickEntry(search: LeadSearch, entry: QuickEntry): LeadSearch {
  const { timeline, financing, ...criteria } = entry;
  const transactionChanged = criteria.transaction !== undefined && criteria.transaction !== search.criteria.transaction;
  const hasBudget = criteria.budgetMin !== undefined || criteria.budgetMax !== undefined;
  const base = transactionChanged && !hasBudget ? { ...search.criteria, budgetMin: undefined, budgetMax: undefined } : search.criteria;
  return {
    ...search,
    criteria: normalizeCriteria({ ...base, ...(hasBudget ? { budgetMin: criteria.budgetMin, budgetMax: criteria.budgetMax } : {}), ...withoutBudget(criteria) }),
    timeline: timeline ?? search.timeline,
    financing: financing ?? search.financing,
  };
}

function withoutBudget(entry: Omit<QuickEntry, "timeline" | "financing">): Omit<QuickEntry, "timeline" | "financing" | "budgetMin" | "budgetMax"> {
  const { budgetMin: _min, budgetMax: _max, ...rest } = entry;
  return Object.fromEntries(Object.entries(rest).filter(([, value]) => value !== undefined));
}
