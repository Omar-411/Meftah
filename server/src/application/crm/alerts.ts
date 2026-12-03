import { matchesFilters } from "../../domain/listing/filters";
import { formatAmount } from "../../domain/shared/format";
import { newId } from "../../domain/shared/id";
import type { Listing, PublicListing } from "../../domain/listing/listing";
import { isOpenStage } from "../../domain/lead/lead";
import { ALERT_MATCH_SCORE, hasCriteria, scoreListing } from "../../domain/matching/matching";
import type { Deps } from "../ports";

/**
 * Called when a listing becomes public. Sends a WhatsApp alert to every saved search that matches.
 * In production the backend owns this; the frontend keeps it so the mock demo behaves like the real flow.
 */
export async function dispatchSavedSearchAlerts(
  deps: Pick<Deps, "accounts" | "alerts" | "agency">,
  listing: PublicListing,
  now: Date,
): Promise<number> {
  const agency = await deps.agency.get();
  if (!agency.whatsappAlertsEnabled) return 0;

  const searches = await deps.accounts.listAllSavedSearches();
  const matching = searches.filter((search) => search.whatsappAlerts && matchesFilters(listing, search.filters));

  for (const search of matching) {
    const price = listing.price === null ? "Prix sur demande" : `${formatAmount(listing.price)} TND`;
    const message = `Nouvelle annonce pour votre recherche « ${search.name} » : ${listing.title} (${listing.locationLabel}) – ${price}. /annonces/${listing.slug}`;
    await deps.alerts.sendWhatsapp({ to: search.whatsappPhone, text: message });
    await deps.accounts.recordAlert({
      id: newId("alr"),
      userId: search.userId,
      savedSearchId: search.id,
      listingId: listing.id,
      listingTitle: listing.title,
      listingSlug: listing.slug,
      channel: "whatsapp",
      message,
      sentAt: now.toISOString(),
    });
  }
  return matching.length;
}

/**
 * Called with the saved listing when it goes on the site: tells each agent about their open prospects
 * (alerts switched on) that it fits well, so they can call the client back before anyone else does.
 */
export async function notifyMatchingLeads(deps: Pick<Deps, "leads" | "notifications">, listing: Listing, now: Date): Promise<number> {
  const leads = await deps.leads.list({ kind: "all" }, {});
  let sent = 0;
  for (const lead of leads) {
    if (!lead.matchAlerts || !isOpenStage(lead.stage) || !hasCriteria(lead.criteria)) continue;
    const match = scoreListing(lead.criteria, listing);
    if (!match || match.score < ALERT_MATCH_SCORE) continue;
    await deps.notifications.add({
      id: newId("ntf"),
      userId: lead.agentId,
      kind: "listing_match",
      title: `Nouveau bien pour ${lead.fullName}`,
      body: `${listing.ref} · ${listing.title} correspond à ${match.score} % à sa recherche.`,
      href: `/crm/prospects/${lead.id}`,
      at: now.toISOString(),
      read: false,
    });
    sent += 1;
  }
  return sent;
}
