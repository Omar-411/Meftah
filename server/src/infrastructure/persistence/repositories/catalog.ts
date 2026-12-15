import { countByCity } from "../../../application/public/city-counts";
import type { AgencyRepository, AgentRepository, CityCount, CrmListingPageQuery, CrmListingQuery, ListingRepository, PublicListingRepository, UserRepository } from "../../../application/ports";
import type { PublicUser } from "../../../domain/account/account";
import type { AgencySettings } from "../../../domain/agency/agency";
import type { Agent } from "../../../domain/agent/agent";
import type { StaffScope } from "../../../domain/auth/session";
import { arrangeByDate } from "../../../domain/listing/dates";
import { matchesFilters, sortListings, type SearchQuery } from "../../../domain/listing/filters";
import { paginate } from "../../../domain/shared/result";
import { isPubliclyVisible, toPublicListing, type Listing, type PublicListing } from "../../../domain/listing/listing";
import type { Collection, Database } from "../database";
import { agentCondition, includesText } from "./scope";

const REF_COUNTER = "listingRef";
export const INITIAL_REF = 1000;

/** What the public site may ever see: published and available (the same rule as isPubliclyVisible). */
const PUBLIC = { visibility: "published", status: "available" } as const;

export class CollectionAgencyRepository implements AgencyRepository {
  private readonly agency: Collection<AgencySettings>;
  constructor(db: Database) {
    this.agency = db.collection<AgencySettings>("agency");
  }
  async get() {
    const [first] = await this.agency.find({ limit: 1 });
    if (!first) throw new Error("Aucune agence configurée : lancez le seed ou définissez ADMIN_EMAIL/ADMIN_PASSWORD.");
    return first;
  }
  async save(agency: AgencySettings) {
    await this.agency.put(agency);
  }
}

export class CollectionAgentRepository implements AgentRepository {
  private readonly agents: Collection<Agent>;
  constructor(db: Database) {
    this.agents = db.collection<Agent>("agents");
  }
  list() {
    return this.agents.all();
  }
  findById(id: string) {
    return this.agents.get(id);
  }
  save(agent: Agent) {
    return this.agents.put(agent);
  }
}

export class CollectionUserRepository implements UserRepository {
  private readonly users: Collection<PublicUser>;
  constructor(db: Database) {
    this.users = db.collection<PublicUser>("users");
  }
  findById(id: string) {
    return this.users.get(id);
  }
  save(user: PublicUser) {
    return this.users.put(user);
  }
}

export class CollectionListingRepository implements ListingRepository {
  private readonly listings: Collection<Listing>;
  private readonly favorites: Collection<{ id: string; userId: string; listingId: string }>;
  constructor(private readonly db: Database) {
    this.listings = db.collection<Listing>("listings");
    this.favorites = db.collection("favorites");
  }

  async list(scope: StaffScope, query: CrmListingQuery) {
    const agentId = agentCondition(scope, query.agentId);
    if (agentId === null) return [];
    const listings = await this.listings.find({
      where: {
        agentId,
        ref: query.ref || undefined,
        status: query.status || undefined,
        visibility: query.visibility || undefined,
        transaction: query.transaction || undefined,
      },
      sort: [["updatedAt", -1]],
    });
    // Free text (including the owner's name, a nested field) stays in memory, on the already narrowed set.
    return query.q ? listings.filter((listing) => includesText([listing.title, listing.ref, listing.district, listing.internal.ownerName], query.q!)) : listings;
  }

  /** Filters like `list`, then the date period/order of the CRM table, then one page. */
  async page(scope: StaffScope, query: CrmListingPageQuery) {
    const matching = await this.list(scope, query);
    return paginate(arrangeByDate(matching, query.sort ?? "recent", query.period, new Date()), query.page, query.pageSize);
  }

  findById(id: string) {
    return this.listings.get(id);
  }

  async findByRef(ref: string) {
    return this.listings.findOne({ ref });
  }

  async nextRef() {
    return `REF-${await this.db.nextCounter(REF_COUNTER, INITIAL_REF)}`;
  }

  async save(listing: Listing) {
    await this.listings.put(listing);
    return listing;
  }

  async remove(id: string) {
    await this.listings.remove(id);
    await this.favorites.removeWhere({ listingId: id });
  }
}

/** Only ever returns the whitelist projection of published + available listings. */
export class CollectionPublicListingRepository implements PublicListingRepository {
  private readonly listings: Collection<Listing>;
  constructor(db: Database) {
    this.listings = db.collection<Listing>("listings");
  }

  private async visible(): Promise<PublicListing[]> {
    return (await this.listings.find({ where: PUBLIC })).map(toPublicListing);
  }

  async search(query: SearchQuery) {
    const matching = sortListings((await this.visible()).filter((listing) => matchesFilters(listing, query.filters)), query.sort);
    const start = (query.page - 1) * query.pageSize;
    return { items: matching.slice(start, start + query.pageSize), total: matching.length, page: query.page, pageSize: query.pageSize };
  }

  async findBySlug(slug: string) {
    const listing = await this.listings.findOne({ slug, ...PUBLIC });
    return listing && isPubliclyVisible(listing) ? toPublicListing(listing) : null;
  }

  async findByIds(ids: readonly string[]) {
    if (ids.length === 0) return [];
    return (await this.listings.find({ where: { id: { in: ids }, ...PUBLIC } })).map(toPublicListing);
  }

  async featured(limit: number) {
    return sortListings(await this.visible(), "recent").slice(0, limit);
  }

  async similarTo(slug: string, limit: number) {
    const visible = await this.visible();
    const current = visible.find((listing) => listing.slug === slug);
    if (!current) return [];
    return visible
      .filter((listing) => listing.slug !== slug && listing.transaction === current.transaction)
      .map((listing) => ({ listing, score: (listing.cityId === current.cityId ? 2 : 0) + (listing.propertyType === current.propertyType ? 1 : 0) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((entry) => entry.listing);
  }

  async cityCounts(): Promise<CityCount[]> {
    return countByCity(await this.visible());
  }
}
