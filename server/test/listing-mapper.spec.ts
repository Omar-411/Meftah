import { planListings } from "../src/infrastructure/import/import-agency-data";
import {
  detectAmenities,
  mapListing,
  normalizeRef,
  parseArea,
  parseContact,
  parsePrice,
  parseRooms,
  resolveLocation,
  resolvePropertyType,
  type RawListing,
} from "../src/infrastructure/import/listing-mapper";
import { findCity } from "../src/domain/shared/locations";
import { isPubliclyVisible, toPublicListing } from "../src/domain/listing/listing";

const row = (overrides: Partial<RawListing>): RawListing => ({
  source: "test.xlsx › Habitation, ligne 2",
  transaction: "rent",
  category: "home",
  ref: "NAL1000",
  type: "Appartement",
  typology: "s+2",
  location: "Jardin de carthage",
  furnished: "",
  locationDetails: "",
  description: "",
  price: "",
  contact: "",
  agent: "",
  availability: "",
  remark: "",
  extra: [],
  ...overrides,
});

const context = { agencyId: "agency_1", agentId: "agent_1", commissionRate: 3, now: new Date("2026-12-01T10:00:00Z") };

describe("spreadsheet price parsing", () => {
  it.each([
    ["1650", "rent", 1650],
    ["2 100 DT", "rent", 2100],
    ["490MDT", "sale", 490_000],
    ["1,191mdt", "sale", 1_191_000],
    ["1,1MDT", "sale", 1_100_000],
    ["14MDT", "sale", 14_000_000],
    ["340.000 md 💰", "sale", 340_000],
    ["500000mdt", "sale", 500_000],
    ["\nPrix de vente 650 MD", "sale", 650_000],
    ["1.5MD", "sale", 1_500_000],
    ["300", "sale", 300_000],
    ["400 mille", "sale", 400_000],
    ["300 malyoun", "sale", 300_000],
    ["60 millions", "sale", 60_000],
  ] as const)("reads %j (%s) as %d", (cell, transaction, expected) => {
    expect(parsePrice(cell, "", transaction, 0).value).toBe(expected);
  });

  it("never takes the tail of a surface for a price", () => {
    const parsed = parsePrice("45m2 gratuit 1450 dt", "", "sale", 508);
    expect(parsed.value).toBe(0);
    expect(parsed.note).toContain("non reconnu");
  });

  it("falls back to the Loyer / Prix line of the description", () => {
    expect(parsePrice("", "Climatisation\n\nLoyer : 1100 dt/mois 💰", "rent", 0).value).toBe(1100);
    expect(parsePrice("", "Prix : 650.000 md 💰", "sale", 0).value).toBe(650_000);
  });

  it("multiplies a price per m² by the surface and says so", () => {
    const parsed = parsePrice("6 500 DT/m² TTC", "", "sale", 93);
    expect(parsed.value).toBe(604_500);
    expect(parsed.note).toContain("93 m²");
    expect(parsePrice("m2 de 2900", "", "sale", 680).value).toBe(1_972_000);
  });

  it("keeps nightly rates out of the monthly price", () => {
    const parsed = parsePrice("", "Tarifs par nuitée :\n* Mai : 300 DT / nuit", "rent", 0);
    expect(parsed.value).toBe(0);
  });
});

describe("spreadsheet field parsing", () => {
  it("reads typologies", () => {
    expect(parseRooms("s2")).toBe(2);
    expect(parseRooms("S+3")).toBe(3);
    expect(parseRooms("s+3-s+4")).toBe(3);
    expect(parseRooms("2S+6")).toBe(6);
    expect(parseRooms("", "terrain")).toBeNull();
  });

  it("prefers the labelled surface and understands Facebook bold digits and spaced thousands", () => {
    expect(parseArea("Jardin 115 m\nSuperficie : 95 m")).toBe(95);
    expect(parseArea("𝟱𝟬𝟴 𝗺²")).toBe(508);
    expect(parseArea("d'une superficie de 2 674 m²")).toBe(2674);
    expect(parseArea("Appartement S2 au 2eme étage")).toBe(0);
    expect(parseArea("Terrain – Chotrana 3\n 508 m² situé à Chotrana 3")).toBe(508);
    expect(parseArea("Duplex S+3\nUn jardin de 10 m²")).toBe(0);
    expect(parseArea("à 300 m du golf, villa de 400 m²")).toBe(400);
  });

  it("maps the agency's spellings to known cities, with the neighbourhood as district", () => {
    expect(resolveLocation("jdc")).toEqual({ cityId: "jardins-de-carthage", district: "Jardins de Carthage" });
    expect(resolveLocation("ain zaghouene nord")).toEqual({ cityId: "ain-zaghouan", district: "Aïn Zaghouan Nord" });
    expect(resolveLocation("chotrana1")?.district).toBe("Chotrana 1");
    expect(resolveLocation("lac2")).toEqual({ cityId: "berges-du-lac", district: "Lac 2" });
    expect(resolveLocation("marsa sidi daoued")).toEqual({ cityId: "la-marsa", district: "Sidi Daoud" });
    expect(resolveLocation("jardin l'aouina")?.cityId).toBe("aouina");
    expect(resolveLocation("", "Local situé à Ras Jbal")?.cityId).toBe("bizerte");
    expect(resolveLocation("residence inconnue")).toBeNull();
  });

  it("only produces city ids the app knows", () => {
    for (const text of ["jdc", "laouina", "azn", "soukra", "lac 1", "gammarth", "marsa", "carthage salambo", "kram", "ghazela", "raoued", "centre urbain", "chat mariem", "ras jbal"]) {
      const cityId = resolveLocation(text)?.cityId;
      expect(cityId && findCity(cityId)).toBeTruthy();
    }
  });

  it("maps property types, keeping villa floors as apartments", () => {
    expect(resolvePropertyType(row({ type: "etage de villa" }))).toMatchObject({ propertyType: "apartment", label: "Étage de villa" });
    expect(resolvePropertyType(row({ type: "apprt" })).propertyType).toBe("apartment");
    expect(resolvePropertyType(row({ type: "triplexe" })).propertyType).toBe("duplex");
    expect(resolvePropertyType(row({ type: "local com" })).propertyType).toBe("commercial");
    expect(resolvePropertyType(row({ type: "bureau" })).propertyType).toBe("office");
    expect(resolvePropertyType(row({ type: "", category: "commercial", description: "Bureau à louer" })).label).toBe("Bureau");
  });

  it("treats only cells with a phone as an owner contact, and ignores the agency's number", () => {
    expect(parseContact("Othmen 20111222")).toEqual({ name: "Othmen", phone: "20 111 222" });
    expect(parseContact("55 000 111 PROP")).toEqual({ name: "", phone: "55 000 111" });
    expect(parseContact("Pour le visiter : 27 653 947")).toBeNull();
    expect(parseContact("direct promoteur")).toBeNull();
  });

  it("does not mistake the Jardins de Carthage for a garden", () => {
    expect(detectAmenities("Appartement aux Jardins de Carthage, climatisation")).toEqual(["ac"]);
    expect(detectAmenities("RDC avec jardin et piscine")).toEqual(["pool", "garden"]);
  });

  it("validates references", () => {
    expect(normalizeRef(" nal4092collab ")).toBe("NAL4092COLLAB");
    expect(normalizeRef("-----------")).toBeNull();
    expect(normalizeRef("NTV")).toBeNull();
  });
});

describe("row → listing", () => {
  it("builds a private draft with everything unparsed kept in the internal notes", () => {
    const { listing, warnings } = mapListing(
      row({
        furnished: "Oui",
        description: "S2 meublé\nSuperficie : 95 m\nClimatisation centrale\nPlace parking\n\nLoyer : 2200 dt/mois",
        contact: "Mme Test 20111222",
        agent: "Nermine",
        remark: "libre en janvier",
      }),
      "NAL1000",
      context,
    );
    expect(listing).toMatchObject({
      ref: "NAL1000",
      visibility: "draft",
      status: "available",
      title: "Appartement S+2 meublé à louer – Jardins de Carthage",
      slug: "appartement-s-2-meuble-a-louer-jardins-de-carthage-nal1000",
      price: 2200,
      builtArea: 95,
      rooms: 2,
      furnished: true,
      cityId: "jardins-de-carthage",
      agentId: "agent_1",
      photos: [],
    });
    expect(listing.amenityIds).toEqual(expect.arrayContaining(["ac", "parking"]));
    expect(listing.internal).toMatchObject({ ownerName: "Mme Test", ownerPhone: "20 111 222" });
    expect(listing.internal.notes).toContain("Agent responsable : Nermine");
    expect(listing.internal.notes).toContain("Remarque : libre en janvier");
    expect(warnings).toEqual([]);
  });

  it("publishes with illustration photos when asked, and hides a missing price", () => {
    const home = mapListing(row({ description: "Loyer : 1500 dt" }), "NAL2000", { ...context, publish: true }).listing;
    expect(isPubliclyVisible(home)).toBe(true);
    expect(home.publishedAt).toBe(context.now.toISOString());
    expect(home.photos).toHaveLength(5);
    expect(home.photos.every((photo) => photo.alt.startsWith("Photo d'illustration"))).toBe(true);
    expect(home.hidePrice).toBe(false);

    const land = mapListing(row({ ref: "NTV1", type: "terrain", typology: "500m2", transaction: "sale" }), "NTV1", { ...context, publish: true }).listing;
    expect(land.photos).toHaveLength(1);
    expect(land.photos[0]?.url).toMatch(/^data:image\/svg\+xml/);
    expect(decodeURIComponent(land.photos[0]?.url ?? "")).toContain("Terrain");
    expect(land.hidePrice).toBe(true);
    expect(toPublicListing(land).price).toBeNull();

    const draft = mapListing(row({}), "NAL2001", context).listing;
    expect(draft).toMatchObject({ visibility: "draft", photos: [], publishedAt: null });
  });

  it("renames duplicate references instead of overwriting", () => {
    const plan = planListings({ rows: [row({}), row({ location: "aouina" })], skipped: [], ignoredSheets: [] }, context, context.now);
    expect(plan.listings.map((listing) => listing.ref)).toEqual(["NAL1000", "NAL1000-2"]);
    expect(new Set(plan.listings.map((listing) => listing.slug)).size).toBe(2);
    expect(plan.warnings.find((warning) => warning.ref === "NAL1000-2")?.messages[0]).toContain("en double");
  });
});

describe("addAgencyData (non-destructive import)", () => {
  it("adds only the new references and leaves existing listings untouched", async () => {
    const { MemoryDatabase } = await import("../src/infrastructure/persistence/memory-database");
    const { CollectionAuthGateway } = await import("../src/infrastructure/persistence/repositories/auth");
    const { addAgencyData, replaceWithAgencyData } = await import("../src/infrastructure/import/import-agency-data");
    const db = new MemoryDatabase();
    const admin = { email: "admin@test.tn", password: "secret-123", fullName: "Admin" };
    await replaceWithAgencyData(db, new CollectionAuthGateway(db), admin, { rows: [row({ ref: "NAL1000" })], skipped: [], ignoredSheets: [] }, { phone: "1" }, { publish: true });
    const listings = db.collection<{ id: string; ref: string; title: string }>("listings");
    const [before] = await listings.all();
    await listings.put({ ...before!, title: "Modifié dans le CRM" });

    const input = { rows: [row({ ref: "nal1000", location: "aouina" }), row({ ref: "NAL2000" })], skipped: [], ignoredSheets: [] };
    const dry = await addAgencyData(db, admin.email, input, { publish: true, dryRun: true });
    expect(dry.listings.map((listing) => listing.ref)).toEqual(["NAL2000"]);
    expect(await listings.all()).toHaveLength(1);

    const outcome = await addAgencyData(db, admin.email, input, { publish: true });
    expect(outcome.alreadyThere).toEqual(["NAL1000"]);
    const after = await listings.all();
    expect(after.map((listing) => listing.ref).sort()).toEqual(["NAL1000", "NAL2000"]);
    expect(after.find((listing) => listing.ref === "NAL1000")?.title).toBe("Modifié dans le CRM");
  });
});
