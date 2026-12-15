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
import { ACCENT, qualityAccent } from "@/components/ui/accent";
import { cn } from "@/lib/cn";
import { requireStaffPage, loadOrRedirect } from "../_lib/guard";
import { FilterForm } from "@/components/ui/filter-form";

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
      <FilterForm className="card relative grid gap-space-sm overflow-hidden p-space-md sm:grid-cols-2 lg:grid-cols-4">
        <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-module to-module/30" />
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
      </FilterForm>
      </CollapsibleFilters>

      <p className="mb-space-sm flex items-center gap-2 font-label-md text-label-md text-on-surface-variant">
        <span className="rounded-full bg-module/10 px-2.5 py-0.5 font-semibold text-module">{pluralize(result.total, "bien")}</span>
        {result.total > result.pageSize && `${firstShown}–${firstShown + listings.length - 1} affichés`}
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
              const completeness = completenessPercent(listing);
              const quality = ACCENT[qualityAccent(completeness)];
              const sale = listing.transaction === "sale";
              return (
                <li
                  key={listing.id}
                  className="group relative flex flex-wrap items-center gap-x-space-lg gap-y-space-sm px-space-md py-space-md transition-colors hover:bg-module/[0.04]"
                >
                  {/* Module-coloured edge on hover. */}
                  <span aria-hidden className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-module opacity-0 transition-opacity group-hover:opacity-100" />

                  <Link href={`/crm/biens/${listing.ref}/modifier`} className="flex min-w-0 flex-1 basis-[340px] items-center gap-space-md">
                    <span className="relative shrink-0">
                      <ListingThumb url={listing.photos[0]?.url ?? null} alt={listing.photos[0]?.alt ?? listing.title} className="h-20 w-28 rounded-xl" />
                      <span
                        className={cn(
                          "absolute left-1.5 top-1.5 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm",
                          sale ? "bg-indigo-500" : "bg-teal-500",
                        )}
                      >
                        {TRANSACTION_LABELS[listing.transaction]}
                      </span>
                    </span>
                    <span className="min-w-0 space-y-1">
                      <span className="block truncate font-label-md text-[14px] font-semibold text-on-surface group-hover:text-module">{listing.title || "Sans titre"}</span>
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 font-body-sm text-body-sm text-on-surface-variant">
                        <span className="rounded-md bg-surface-container-low px-1.5 py-0.5 font-mono text-[11px] font-semibold text-on-surface">{listing.ref}</span>
                        <span className="inline-flex items-center gap-1">
                          <Icon name="home_work" className="text-[15px] text-outline" />
                          {PROPERTY_TYPE_LABELS[listing.propertyType]}
                        </span>
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <Icon name="location_on" className="text-[15px] text-outline" />
                          <span className="truncate">{listing.district ? `${listing.district}, ` : ""}{cityLabel(listing.cityId)}</span>
                        </span>
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <VisibilityBadge visibility={listing.visibility} />
                        <ListingStatusBadge status={listing.status} transaction={listing.transaction} />
                        <span
                          className="inline-flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant"
                          title={`Ajouté le ${formatLongDateFr(new Date(listing.createdAt))} à ${formatTimeFr(new Date(listing.createdAt))} · modifié le ${formatLongDateFr(new Date(listing.updatedAt))}`}
                        >
                          <Icon name="schedule" className="text-[14px]" />
                          {sort === "updated" ? "Modifié" : "Ajouté"} {formatSinceFr(shown, now)}
                        </span>
                      </span>
                    </span>
                  </Link>

                  <span className="w-36 shrink-0">
                    <Amount value={listing.price} className="text-[17px]" />
                    <span className="block font-label-sm text-label-sm text-on-surface-variant">{sale ? "Prix de vente" : "Loyer / mois"}</span>
                  </span>

                  <span className="hidden w-24 shrink-0 md:block" title="Qualité de l'annonce">
                    <span className="mb-1 flex items-center justify-between font-label-sm text-label-sm">
                      <span className="text-on-surface-variant">Qualité</span>
                      <span className={cn("font-bold", quality.text)}>{completeness}%</span>
                    </span>
                    <span className="block h-1.5 overflow-hidden rounded-full bg-surface-container-low">
                      <span className={cn("block h-full rounded-full", quality.bar)} style={{ width: `${completeness}%` }} />
                    </span>
                  </span>

                  <span className="ml-auto shrink-0">
                    <ListingRowActions id={listing.id} listingRef={listing.ref} title={listing.title || "Sans titre"} visibility={listing.visibility} status={listing.status} />
                  </span>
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
