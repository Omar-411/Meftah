import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put, Query } from "@nestjs/common";
import { z } from "zod";
import { deleteListing, listCrmListings, pageCrmListings, saveListing, setListingState } from "../../../application/crm/listings";
import { getListingRecord } from "../../../application/crm/records";
import { CRM_LISTINGS_PAGE_SIZE, type Deps } from "../../../application/ports";
import type { Session } from "../../../domain/auth/session";
import type { Listing } from "../../../domain/listing/listing";
import { DEPS } from "../../tokens";
import { listingBody } from "../schemas";
import { Audit, findListing } from "../audit";
import { CurrentSession } from "../session";
import { unwrap, ZodPipe } from "../zod";

type ListingBody = z.infer<typeof listingBody>;

/** Lenient on purpose (like the public search): a bad value falls back to its default instead of a 400. */
const optionalText = z.string().trim().min(1).optional().catch(undefined);
const pageQuery = z.object({
  q: optionalText,
  ref: optionalText,
  status: z.enum(["available", "reserved", "closed"]).optional().catch(undefined),
  visibility: z.enum(["draft", "published"]).optional().catch(undefined),
  transaction: z.enum(["sale", "rent"]).optional().catch(undefined),
  agentId: optionalText,
  sort: z.enum(["recent", "oldest", "updated"]).optional().catch(undefined),
  period: z.enum(["week", "month", "older3m"]).optional().catch(undefined),
  page: z.coerce.number().int().positive().catch(1),
  pageSize: z.coerce.number().int().positive().max(100).catch(CRM_LISTINGS_PAGE_SIZE),
});

@Controller("crm/listings")
export class CrmListingsController {
  constructor(@Inject(DEPS) private readonly deps: Deps) {}

  /** The server owns id, ref, slug, agency and timestamps; whatever the client sends for them is replaced. */
  private async toDraft(body: ListingBody, id: string): Promise<Listing> {
    const agency = await this.deps.agency.get();
    return { ...body, id, ref: "", slug: "", agencyId: agency.id, createdAt: "", updatedAt: "", publishedAt: null };
  }

  @Get()
  list(
    @CurrentSession() session: Session | null,
    @Query("q") q?: string,
    @Query("ref") ref?: string,
    @Query("status") status?: Listing["status"],
    @Query("visibility") visibility?: Listing["visibility"],
    @Query("transaction") transactionType?: Listing["transaction"],
    @Query("agentId") agentId?: string,
  ) {
    return listCrmListings(this.deps, session, { q, ref, status, visibility, transaction: transactionType, agentId });
  }

  /** One page of the CRM table. Declared before ":id" so "paged" is not read as an id. */
  @Get("paged")
  paged(@CurrentSession() session: Session | null, @Query() raw: Record<string, unknown>) {
    return pageCrmListings(this.deps, session, pageQuery.parse(raw));
  }

  @Get(":id")
  one(@Param("id") id: string, @CurrentSession() session: Session | null) {
    return getListingRecord(this.deps, session, id);
  }

  @Post()
  @Audit("listing.create")
  async create(@Body(new ZodPipe(listingBody)) body: ListingBody, @CurrentSession() session: Session | null) {
    return unwrap(await saveListing(this.deps, session, await this.toDraft(body, ""), new Date()));
  }

  @Put(":id")
  @Audit("listing.update", { resolve: findListing })
  async update(@Param("id") id: string, @Body(new ZodPipe(listingBody)) body: ListingBody, @CurrentSession() session: Session | null) {
    await getListingRecord(this.deps, session, id);
    return unwrap(await saveListing(this.deps, session, await this.toDraft(body, id), new Date()));
  }

  @Post(":id/publish")
  @Audit("listing.publish", { resolve: findListing })
  @HttpCode(200)
  async publish(@Param("id") id: string, @CurrentSession() session: Session | null) {
    return unwrap(await setListingState(this.deps, session, id, { visibility: "published" }, new Date()));
  }

  @Post(":id/unpublish")
  @Audit("listing.unpublish", { resolve: findListing })
  @HttpCode(200)
  async unpublish(@Param("id") id: string, @CurrentSession() session: Session | null) {
    return unwrap(await setListingState(this.deps, session, id, { visibility: "draft" }, new Date()));
  }

  @Delete(":id")
  @Audit("listing.delete", { resolve: findListing, before: true })
  @HttpCode(204)
  async remove(@Param("id") id: string, @CurrentSession() session: Session | null) {
    await deleteListing(this.deps, session, id);
  }
}
