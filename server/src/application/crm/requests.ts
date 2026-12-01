import { scopeOf, type Session } from "../../domain/auth/session";
import type { Lead } from "../../domain/lead/lead";
import { requireStaff } from "../guards";
import type { Deps } from "../ports";
import { toListingBrief, type ListingBrief } from "./types";

/**
 * The inbox of messages sent from listing pages. A request is a lead whose source is the website;
 * its stage says where it is: "new" is still to handle, "lost" is archived, anything else has been handled.
 */
export type RequestTab = "todo" | "handled" | "archived" | "all";

export const REQUEST_TABS: readonly RequestTab[] = ["todo", "handled", "archived", "all"];

export const REQUEST_TAB_LABELS: Record<RequestTab, string> = {
  todo: "À traiter",
  handled: "Traitées",
  archived: "Archivées",
  all: "Toutes",
};

export interface SiteRequest {
  readonly lead: Lead;
  readonly listing: ListingBrief | null;
  readonly agentName: string;
}

export interface RequestInbox {
  readonly tab: RequestTab;
  readonly items: readonly SiteRequest[];
  readonly counts: Readonly<Record<RequestTab, number>>;
}

const tabOf = (lead: Lead): Exclude<RequestTab, "all"> => (lead.stage === "new" ? "todo" : lead.stage === "lost" ? "archived" : "handled");

const isSiteRequest = (lead: Lead) => lead.source === "website";

export async function getRequestInbox(deps: Pick<Deps, "leads" | "listings" | "agents">, session: Session | null, tab: RequestTab): Promise<RequestInbox> {
  const scope = scopeOf(requireStaff(session));
  const [leads, listings, agents] = await Promise.all([deps.leads.list(scope, {}), deps.listings.list({ kind: "all" }, {}), deps.agents.list()]);
  const requests = leads.filter(isSiteRequest);
  const listingById = new Map(listings.map((listing) => [listing.id, toListingBrief(listing)]));
  const agentName = new Map(agents.map((agent) => [agent.id, agent.fullName]));

  const counts = { todo: 0, handled: 0, archived: 0, all: requests.length };
  for (const lead of requests) counts[tabOf(lead)] += 1;

  return {
    tab,
    counts,
    items: requests
      .filter((lead) => tab === "all" || tabOf(lead) === tab)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((lead) => ({
        lead,
        listing: lead.listingId ? (listingById.get(lead.listingId) ?? null) : null,
        agentName: agentName.get(lead.agentId) ?? "—",
      })),
  };
}

/** For the sidebar badge: requests from the site nobody has handled yet. */
export async function countRequestsToHandle(deps: Pick<Deps, "leads">, session: Session | null): Promise<number> {
  const scope = scopeOf(requireStaff(session));
  const fresh = await deps.leads.list(scope, { stage: "new" });
  return fresh.filter(isSiteRequest).length;
}
