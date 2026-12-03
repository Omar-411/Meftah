import { applyQuickEntry, describeCriteria, normalizeCriteria, parseQuickEntry, type LeadSearch } from "../src/domain/lead/criteria";
import { EMPTY_CRITERIA, leadTemperature, phoneKey } from "../src/domain/lead/lead";
import { rankMatches, scoreListing, wideningSuggestions, type MatchCandidate } from "../src/domain/matching/matching";

const listing = (overrides: Partial<MatchCandidate> = {}): MatchCandidate => ({
  id: "l1",
  transaction: "sale",
  propertyType: "villa",
  cityId: "la-marsa",
  price: 850_000,
  rooms: 4,
  builtArea: 300,
  status: "available",
  visibility: "published",
  amenityIds: ["pool", "garden"],
  ...overrides,
});

describe("quick entry", () => {
  it("reads a sentence the way an agent types it on a call", () => {
    expect(parseQuickEntry("villa S+4 la marsa ou gammarth entre 700 et 900 mille, piscine, crédit accordé")).toEqual({
      transaction: undefined,
      propertyTypes: ["villa"],
      cityIds: ["la-marsa", "gammarth"],
      minRooms: 4,
      budgetMin: 700_000,
      budgetMax: 900_000,
      amenityIds: ["pool"],
      financing: "loan_approved",
    } as never);
  });

  it("understands rents, short forms and spoken amounts", () => {
    expect(parseQuickEntry("appart S+2 location lac 2 500 dt parking")).toMatchObject({ transaction: "rent", propertyTypes: ["apartment"], cityIds: ["berges-du-lac"], minRooms: 2, budgetMax: 2500, amenityIds: ["parking"] });
    expect(parseQuickEntry("maison 1,2 million")).toMatchObject({ propertyTypes: ["villa"], budgetMax: 1_200_000 });
    expect(parseQuickEntry("achat 650k")).toMatchObject({ transaction: "sale", budgetMax: 650_000 });
    expect(parseQuickEntry("budget 800")).toMatchObject({ budgetMax: 800_000 });
    expect(parseQuickEntry("à partir de 400 mille")).toMatchObject({ budgetMin: 400_000 });
    expect(parseQuickEntry("terrain 500 m2 au moins")).toMatchObject({ propertyTypes: ["land"], minArea: 500 });
  });

  it("tells the Jardins de Carthage from Carthage, and reads zone groups", () => {
    expect(parseQuickEntry("jardins de carthage").cityIds).toEqual(["jardins-de-carthage"]);
    expect(parseQuickEntry("carthage").cityIds).toEqual(["carthage"]);
    expect(parseQuickEntry("banlieue nord").cityIds).toEqual(["la-marsa", "gammarth", "carthage", "sidi-bou-said", "le-kram"]);
    expect(parseQuickEntry("ennasr").cityIds).toEqual(["ennasr"]);
  });

  it("does not take small numbers or delays for a budget", () => {
    const entry = parseQuickEntry("2 enfants, dans 2 mois");
    expect(entry.budgetMax).toBeUndefined();
    expect(entry.timeline).toBe("within_3_months");
    expect(parseQuickEntry("pas urgent").timeline).toBe("later");
    expect(parseQuickEntry("c'est urgent, paiement comptant")).toMatchObject({ timeline: "now", financing: "cash" });
    expect(parseQuickEntry("doit vendre d'abord").financing).toBe("must_sell");
  });

  it("only changes what the sentence mentions", () => {
    const search: LeadSearch = { criteria: { ...EMPTY_CRITERIA, propertyTypes: ["duplex"], budgetMax: 500_000 }, timeline: "now", financing: null, matchAlerts: true };
    const next = applyQuickEntry(search, parseQuickEntry("gammarth"));
    expect(next.criteria).toMatchObject({ propertyTypes: ["duplex"], cityIds: ["gammarth"], budgetMax: 500_000 });
    expect(next.timeline).toBe("now");
    // Switching to a rent clears a sale budget that no longer makes sense.
    expect(applyQuickEntry(search, parseQuickEntry("location")).criteria.budgetMax).toBeUndefined();
  });
});

describe("criteria", () => {
  it("drops unknown values and a minimum above the maximum", () => {
    expect(normalizeCriteria({ transaction: "rent", propertyTypes: ["villa", "castle"], cityIds: ["la-marsa", "paris"], budgetMin: 9000, budgetMax: 3000, minRooms: 9, amenityIds: ["pool", "helipad"] })).toEqual({
      transaction: "rent",
      propertyTypes: ["villa"],
      cityIds: ["la-marsa"],
      budgetMin: undefined,
      budgetMax: 3000,
      minRooms: 5,
      minArea: undefined,
      amenityIds: ["pool"],
    });
  });

  it("describes a search in one line, rents in exact dinars", () => {
    expect(describeCriteria({ transaction: "sale", propertyTypes: ["villa", "duplex"], cityIds: ["la-marsa"], budgetMin: 650_000, budgetMax: 900_000, minRooms: 3 })).toBe(
      "Achat · villa ou duplex · S+3 min. · La Marsa · 650k – 900k TND",
    );
    expect(describeCriteria({ transaction: "rent", propertyTypes: [], cityIds: [], budgetMax: 1500 })).toBe("Location · toutes zones · ≤ 1 500 TND/mois");
  });

  it("recognises the same phone written differently", () => {
    expect(phoneKey("+216 98 123 456")).toBe("98123456");
    expect(phoneKey("0021698123456")).toBe("98123456");
    expect(phoneKey("98.123.456")).toBe("98123456");
    expect(phoneKey("123")).toBe("");
  });

  it("rates how serious a client is", () => {
    const sale = { criteria: { transaction: "sale" as const } };
    expect(leadTemperature({ ...sale, timeline: null })).toBeNull();
    expect(leadTemperature({ ...sale, timeline: "now", financing: "cash" })).toBe("hot");
    expect(leadTemperature({ ...sale, timeline: "within_3_months", financing: "loan_approved" })).toBe("hot");
    expect(leadTemperature({ ...sale, timeline: "within_3_months", financing: "loan_pending" })).toBe("warm");
    expect(leadTemperature({ ...sale, timeline: "later", financing: "must_sell" })).toBe("cold");
    expect(leadTemperature({ criteria: { transaction: "rent" }, timeline: "now", financing: "must_sell" })).toBe("hot");
  });
});

describe("matching", () => {
  const criteria = { transaction: "sale" as const, propertyTypes: ["villa" as const], cityIds: ["la-marsa"], budgetMax: 800_000, minRooms: 4, amenityIds: ["pool", "sea-view"] };

  it("says what fits and what does not", () => {
    const match = scoreListing(criteria, listing());
    expect(match?.reasons).toEqual(expect.arrayContaining(["Villa / Maison", "La Marsa", "S+4", "Piscine"]));
    expect(match?.misses).toEqual(["+6 % du budget", "Sans vue mer"]);
    expect(scoreListing(criteria, listing({ amenityIds: ["pool", "sea-view"], price: 790_000 }))?.score).toBe(100);
  });

  it("still excludes the wrong transaction and listings off the site", () => {
    expect(scoreListing(criteria, listing({ transaction: "rent" }))).toBeNull();
    expect(scoreListing(criteria, listing({ visibility: "draft" }))).toBeNull();
  });

  it("proposes concessions that bring up more very close listings", () => {
    const stock = [
      listing({ id: "a", amenityIds: ["pool", "sea-view"], price: 780_000 }),
      listing({ id: "b", cityId: "gammarth", amenityIds: ["pool", "sea-view"], price: 760_000 }),
      listing({ id: "c", amenityIds: ["pool", "sea-view"], price: 900_000 }),
    ];
    expect(rankMatches(criteria, stock).filter((m) => m.score >= 80).map((m) => m.listingId)).toEqual(["a"]);
    const labels = wideningSuggestions(criteria, stock).map((s) => `${s.label} +${s.gain}`);
    expect(labels).toEqual(expect.arrayContaining(["+ Gammarth +1", "Budget à 920 000 TND +1"]));
  });
});
