import type { AgencySettings } from "../../domain/agency/agency";
import type { Agent } from "../../domain/agent/agent";
import type { Listing } from "../../domain/listing/listing";
import type { Database } from "../persistence/database";
import type { CollectionAuthGateway } from "../persistence/repositories/auth";
import { bootstrapDatabase, type AdminAccount } from "../seed/seed-loader";
import type { WorkbookRows } from "./agency-workbook";
import { mapListing, normalizeRef } from "./listing-mapper";

export interface ListingWarning {
  readonly ref: string;
  readonly source: string;
  readonly messages: readonly string[];
}

export interface ImportPlan {
  readonly listings: Listing[];
  readonly warnings: ListingWarning[];
}

/** Turns raw rows into listings owned by one agent. Duplicate references get a "-2", "-3"… suffix. */
export function planListings(input: WorkbookRows, owner: { agencyId: string; agentId: string; commissionRate: number; publish?: boolean }, now: Date): ImportPlan {
  const seen = new Map<string, number>();
  const listings: Listing[] = [];
  const warnings: ListingWarning[] = [];

  for (const row of input.rows) {
    const baseRef = normalizeRef(row.ref);
    if (!baseRef) continue; // already reported as skipped by the reader
    const occurrence = (seen.get(baseRef) ?? 0) + 1;
    seen.set(baseRef, occurrence);
    const ref = occurrence === 1 ? baseRef : `${baseRef}-${occurrence}`;

    const { listing, warnings: messages } = mapListing(row, ref, { ...owner, now });
    const all = occurrence === 1 ? messages : [`référence ${baseRef} en double, renommée ${ref}`, ...messages];
    listings.push(listing);
    if (all.length > 0) warnings.push({ ref, source: row.source, messages: all });
  }
  return { listings, warnings };
}

export interface ImportOutcome extends ImportPlan {
  readonly admin: Agent;
}

export interface AddOutcome extends ImportOutcome {
  /** References from the spreadsheets already in the database: left exactly as they are. */
  readonly alreadyThere: string[];
}

/** References of every listing already stored (uppercase, as normalizeRef gives them). */
export async function existingListingRefs(db: Database): Promise<Set<string>> {
  return new Set((await db.collection<Listing>("listings").all()).map((listing) => listing.ref.toUpperCase()));
}

/**
 * Non-destructive import: adds the spreadsheet rows whose reference is NOT in the database yet, owned by the
 * admin account. Existing listings, leads, prospects, users… are never touched. With `dryRun` nothing is written.
 */
export async function addAgencyData(
  db: Database,
  adminEmail: string,
  rows: WorkbookRows,
  options: { publish: boolean; dryRun?: boolean; transform?: (listing: Listing) => Listing | null },
  now = new Date(),
): Promise<AddOutcome> {
  const [agency] = await db.collection<AgencySettings>("agency").all();
  const agents = await db.collection<Agent>("agents").all();
  const owner = agents.find((agent) => agent.email.toLowerCase() === adminEmail) ?? agents.find((agent) => agent.role === "admin");
  if (!agency || !owner) throw new Error("Base vide ou sans administrateur : lancez d'abord l'import complet (sans --add).");

  const existing = await existingListingRefs(db);
  const planned = planListings(rows, { agencyId: agency.id, agentId: owner.id, commissionRate: owner.defaultCommissionRate, publish: options.publish }, now);
  const alreadyThere = planned.listings.filter((listing) => existing.has(listing.ref.toUpperCase())).map((listing) => listing.ref);
  const fresh = planned.listings.filter((listing) => !existing.has(listing.ref.toUpperCase()));
  const transform = options.transform;
  const kept = transform ? fresh.flatMap((listing) => transform(listing) ?? []) : fresh;
  const keptRefs = new Set(kept.map((listing) => listing.ref));
  if (!options.dryRun) {
    const listings = db.collection<Listing>("listings");
    for (const listing of kept) await listings.put(listing);
  }
  return { listings: kept, warnings: planned.warnings.filter((warning) => keptRefs.has(warning.ref)), admin: owner, alreadyThere };
}

/**
 * Wipes the database, recreates the agency and its admin, then stores the imported listings, owned by the admin:
 * published with stand-in photos, or as drafts without photos. Destructive by design: the caller confirms first.
 */
export async function replaceWithAgencyData(
  db: Database,
  auth: CollectionAuthGateway,
  admin: AdminAccount,
  rows: WorkbookRows,
  agencyContact: { phone: string },
  options: { publish: boolean; transform?: (listing: Listing) => Listing | null },
  now = new Date(),
): Promise<ImportOutcome> {
  await db.reset();
  await bootstrapDatabase(db, auth, { demoData: false, admin }, now);

  const [agency] = await db.collection<AgencySettings>("agency").all();
  const [adminAgent] = await db.collection<Agent>("agents").all();
  if (!agency || !adminAgent) throw new Error("L'agence ou l'administrateur n'a pas été créé.");

  await db.collection<AgencySettings>("agency").put({ ...agency, phone: agencyContact.phone, whatsapp: agencyContact.phone });
  // The admin owns every listing, so its number is the "Appeler" / "WhatsApp" button on each ad.
  await db.collection<Agent>("agents").put({ ...adminAgent, phone: agencyContact.phone, whatsapp: agencyContact.phone });

  const planned = planListings(rows, { agencyId: agency.id, agentId: adminAgent.id, commissionRate: adminAgent.defaultCommissionRate, publish: options.publish }, now);
  // e.g. real photos from the agency's folders replace the stand-ins (see photo-folders.ts); null leaves a listing out.
  const transform = options.transform;
  const kept = transform ? planned.listings.flatMap((listing) => transform(listing) ?? []) : planned.listings;
  const keptRefs = new Set(kept.map((listing) => listing.ref));
  const plan = { listings: kept, warnings: planned.warnings.filter((warning) => keptRefs.has(warning.ref)) };
  const listings = db.collection<Listing>("listings");
  for (const listing of plan.listings) await listings.put(listing);
  return { ...plan, admin: adminAgent };
}
