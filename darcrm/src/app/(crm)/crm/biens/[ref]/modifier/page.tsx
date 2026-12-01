import type { Metadata } from "next";
import { listAgentOptions } from "@/application/crm/admin";
import { getListingForEdit } from "@/application/crm/listings";
import { formatSinceFr } from "@/domain/listing/dates";
import { formatLongDateFr, formatTimeFr } from "@/domain/shared/format";
import { getDeps } from "@/infrastructure/container";
import { ListingForm } from "@/components/crm/listing-form";
import { PageHeader } from "@/components/crm/page-header";
import { Icon } from "@/components/ui/icon";
import { loadOrRedirect, requireStaffPage } from "../../../_lib/guard";

export const metadata: Metadata = { title: "Modifier le bien" };

type Props = { params: Promise<{ ref: string }>; searchParams: Promise<{ cree?: string }> };

export default async function EditListingPage({ params, searchParams }: Props) {
  const [{ ref }, { cree }] = await Promise.all([params, searchParams]);
  const session = await requireStaffPage(`/crm/biens/${ref}/modifier`);
  const deps = getDeps();
  const [listing, agents] = await loadOrRedirect(() => Promise.all([getListingForEdit(deps, session, ref), listAgentOptions(deps, session)]));
  const agentOptions = session.role === "admin" ? agents.map((agent) => ({ id: agent.id, label: agent.fullName })) : [];

  const now = new Date();
  const exact = (iso: string) => `${formatLongDateFr(new Date(iso))} à ${formatTimeFr(new Date(iso))}`;
  const dates = [
    { icon: "add_circle", label: "Ajouté", iso: listing.createdAt },
    { icon: "edit", label: "Modifié", iso: listing.updatedAt },
    ...(listing.visibility === "published" && listing.publishedAt ? [{ icon: "public", label: "En ligne depuis", iso: listing.publishedAt }] : []),
  ];

  return (
    <>
      <PageHeader
        title={listing.title || listing.ref}
        subtitle={cree ? `Bien ${listing.ref} créé. Complétez l'annonce puis publiez-la.` : `Réf. ${listing.ref}`}
      />
      <ul className="-mt-space-md mb-space-lg flex flex-wrap gap-x-space-lg gap-y-1 font-label-sm text-label-sm text-on-surface-variant">
        {dates.map((date) => (
          <li key={date.label} className="flex items-center gap-1" title={exact(date.iso)}>
            <Icon name={date.icon} className="text-[16px]" />
            {date.label} <span className="font-semibold text-on-surface">{formatSinceFr(date.iso, now)}</span>
          </li>
        ))}
      </ul>
      <ListingForm key={listing.updatedAt} initial={listing} agentOptions={agentOptions} />
    </>
  );
}
