import type { Metadata } from "next";
import Link from "next/link";
import { pageCrmListings } from "@/application/crm/listings";
import { CRM_LISTINGS_PAGE_SIZE, type CrmListingQuery } from "@/application/ports";
import { PROPERTY_TYPE_LABELS, TRANSACTION_LABELS, type ListingStatus, type TransactionType, type Visibility } from "@/domain/listing/catalog";
import {
  ADDED_PERIOD_LABELS,
  CRM_LISTING_SORT_LABELS,
  formatSinceFr,
  type AddedPeriod,
  type CrmListingSort,
} from "@/domain/listing/dates";
import { completenessPercent } from "@/domain/listing/listing";
import { formatLongDateFr, formatTimeFr, pluralize } from "@/domain/shared/format";
import { cityLabel } from "@/domain/shared/locations";
import { getDeps } from "@/infrastructure/container";
import { ListingRowActions } from "@/components/crm/listing-row-actions";
import { ListingStatusBadge, VisibilityBadge } from "@/components/crm/badges";
import { ListingThumb } from "@/components/crm/listing-thumb";
import { PageHeader } from "@/components/crm/page-header";
import { Amount } from "@/components/ui/amount";
import { AutoSubmitSelect } from "@/components/ui/auto-submit-select";
import { CollapsibleFilters } from "@/components/ui/collapsible-filters";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { TextInput } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Pagination } from "@/components/ui/pagination";
import { requireStaffPage, loadOrRedirect } from "../_lib/guard";

export const metadata: Metadata = { title: "Biens" };

type SearchParams = Promise<Record<string, string | undefined>>;

const pick = <T extends string>(values: readonly T[], raw: string | undefined): T | undefined => values.find((value) => value === raw);

const SORTS = Object.keys(CRM_LISTING_SORT_LABELS) as CrmListingSort[];
const PERIODS = Object.keys(ADDED_PERIOD_LABELS) as AddedPeriod[];

function parseQuery(params: Record<string, string | undefined>): CrmListingQuery {
  return {
    q: params.q?.trim() || undefined,
    status: pick<ListingStatus>(["available", "reserved", "closed"], params.statut),
    visibility: pick<Visibility>(["draft", "published"], params.visibilite),
    transaction: pick<TransactionType>(["sale", "rent"], params.type),
  };
}

export default async function ListingsAdminPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireStaffPage("/crm/biens");
  const params = await searchParams;
  const query = parseQuery(params);
  const sort = pick(SORTS, params.tri) ?? "recent";
  const period = pick(PERIODS, params.ajout);
  const now = new Date();

  const requestedPage = Number(params.page) || 1;
  const result = await loadOrRedirect(() => pageCrmListings(getDeps(), session, { ...query, sort, period, page: requestedPage, pageSize: CRM_LISTINGS_PAGE_SIZE }));
  const listings = result.items;
  const filtered = Object.values(query).some(Boolean) || period !== undefined;
  const firstShown = (result.page - 1) * result.pageSize + 1;

  /** Same filters and order, another page. Page 1 has no "page" param, so filter links stay clean. */
  const hrefFor = (target: number) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value && key !== "page") search.set(key, value);
    if (target > 1) search.set("page", String(target));
    const text = search.toString();
    return text ? `/crm/biens?${text}` : "/crm/biens";
  };

  return (
    <>
      <PageHeader
        title="Biens"
        subtitle={session.role === "admin" ? "Tous les biens de l'agence." : "Vos biens. Les modifications sont visibles sur le site dès l'enregistrement."}
        actions={
          <ButtonLink href="/crm/biens/nouveau">
            <Icon name="add" className="text-[20px]" />
            Nouveau bien
          </ButtonLink>
        }
      />

      <CollapsibleFilters activeCount={Object.values(query).filter(Boolean).length + (period ? 1 : 0)} className="mb-space-md">
      <form method="get" className="card grid gap-space-sm p-space-md sm:grid-cols-2 lg:grid-cols-4">
        <TextInput name="q" placeholder="Réf., titre ou quartier" defaultValue={query.q} aria-label="Rechercher un bien" />
        <AutoSubmitSelect name="type" defaultValue={query.transaction ?? ""} aria-label="Transaction">
          <option value="">Vente et location</option>
          <option value="sale">Vente</option>
          <option value="rent">Location</option>
        </AutoSubmitSelect>
        <AutoSubmitSelect name="visibilite" defaultValue={query.visibility ?? ""} aria-label="Visibilité">
          <option value="">En ligne et brouillons</option>
          <option value="published">En ligne</option>
          <option value="draft">Brouillons</option>
        </AutoSubmitSelect>
        <AutoSubmitSelect name="statut" defaultValue={query.status ?? ""} aria-label="Statut">
          <option value="">Tous les statuts</option>
          <option value="available">Disponible</option>
          <option value="reserved">Réservé</option>
          <option value="closed">Vendu / loué</option>
        </AutoSubmitSelect>
        <AutoSubmitSelect name="ajout" defaultValue={period ?? ""} aria-label="Date d'ajout">
          <option value="">Toutes les dates d&apos;ajout</option>
          {PERIODS.map((value) => (
            <option key={value} value={value}>{ADDED_PERIOD_LABELS[value]}</option>
          ))}
        </AutoSubmitSelect>
        <AutoSubmitSelect name="tri" defaultValue={sort} aria-label="Trier">
          {SORTS.map((value) => (
            <option key={value} value={value}>Tri : {CRM_LISTING_SORT_LABELS[value].toLowerCase()}</option>
          ))}
        </AutoSubmitSelect>
        <div className="flex items-center gap-space-sm sm:col-span-2 lg:justify-end">
          <Button type="submit" variant="secondary">
            <Icon name="search" className="text-[20px]" />
            Filtrer
          </Button>
          {(filtered || sort !== "recent") && <ButtonLink href="/crm/biens" variant="ghost">Effacer</ButtonLink>}
        </div>
      </form>
      </CollapsibleFilters>

      <p className="mb-space-sm font-label-md text-label-md text-on-surface-variant">
        {pluralize(result.total, "bien")}
        {result.total > result.pageSize && ` · ${firstShown}–${firstShown + listings.length - 1} affichés`}
      </p>

      {listings.length === 0 ? (
        <EmptyState
          icon="home_work"
          title={filtered ? "Aucun bien ne correspond" : "Aucun bien pour le moment"}
          description={filtered ? "Modifiez ou effacez les filtres." : "Créez votre première annonce : elle apparaîtra sur le site dès sa publication."}
          action={!filtered && <ButtonLink href="/crm/biens/nouveau">Créer un bien</ButtonLink>}
        />
      ) : (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-outline-variant/30">
            {listings.map((listing) => {
              const shown = sort === "updated" ? listing.updatedAt : listing.createdAt;
              return (
                <li key={listing.id} className="flex flex-wrap items-center gap-space-md px-space-md py-space-sm transition-colors hover:bg-surface-container-low/60">
                  <Link href={`/crm/biens/${listing.ref}/modifier`} className="flex min-w-[260px] flex-1 items-center gap-space-md">
                    <ListingThumb url={listing.photos[0]?.url ?? null} alt={listing.photos[0]?.alt ?? listing.title} />
                    <span className="min-w-0">
                      <span className="block truncate font-label-md text-label-md font-semibold text-on-surface">{listing.title || "Sans titre"}</span>
                      <span className="block truncate font-body-sm text-body-sm text-on-surface-variant">
                        {listing.ref} · {PROPERTY_TYPE_LABELS[listing.propertyType]} · {TRANSACTION_LABELS[listing.transaction]} · {listing.district ? `${listing.district}, ` : ""}
                        {cityLabel(listing.cityId)}
                      </span>
                    </span>
                  </Link>
                  <Amount value={listing.price} className="w-36 text-[16px]" />
                  <span className="flex items-center gap-1.5">
                    <VisibilityBadge visibility={listing.visibility} />
                    <ListingStatusBadge status={listing.status} transaction={listing.transaction} />
                  </span>
                  <span
                    className="hidden w-32 font-label-sm text-label-sm text-on-surface-variant lg:block"
                    title={`Ajouté le ${formatLongDateFr(new Date(listing.createdAt))} à ${formatTimeFr(new Date(listing.createdAt))} · modifié le ${formatLongDateFr(new Date(listing.updatedAt))}`}
                  >
                    <span className="block">{sort === "updated" ? "Modifié" : "Ajouté"}</span>
                    <span className="block font-semibold text-on-surface">{formatSinceFr(shown, now)}</span>
                  </span>
                  <span className="hidden w-12 text-right font-label-sm text-label-sm text-on-surface-variant md:block" title="Qualité de l'annonce">{completenessPercent(listing)}%</span>
                  <ListingRowActions id={listing.id} listingRef={listing.ref} title={listing.title || "Sans titre"} visibility={listing.visibility} status={listing.status} />
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <Pagination page={result.page} total={result.total} pageSize={result.pageSize} hrefFor={hrefFor} />
    </>
  );
}
