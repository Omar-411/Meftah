import type { Metadata } from "next";
import { listMatchableListings } from "@/application/crm/leads";
import { getDeps } from "@/infrastructure/container";
import { CallSheet } from "@/components/crm/call-sheet";
import { PageHeader } from "@/components/crm/page-header";
import { loadOrRedirect, requireStaffPage } from "../../_lib/guard";

export const metadata: Metadata = { title: "Nouveau prospect" };

export default async function NewLeadPage() {
  const session = await requireStaffPage("/crm/prospects/nouveau");
  const listings = await loadOrRedirect(() => listMatchableListings(getDeps(), session));

  return (
    <>
      <PageHeader title="Nouveau prospect" subtitle="À remplir pendant l'appel : les biens qui correspondent s'affichent au fur et à mesure. Le prospect vous est assigné." />
      <CallSheet listings={listings} listingOptions={listings.map((listing) => ({ id: listing.id, label: `${listing.ref} · ${listing.title}` }))} />
    </>
  );
}
