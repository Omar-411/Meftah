import type { Metadata } from "next";
import { getDeps } from "@/infrastructure/container";
import { searchListings } from "@/application/public/listings";
import { describeFilters, hasAnyFilter, parseSearchParams, searchHref } from "@/domain/listing/filters";
import { pluralize, whatsappLink } from "@/domain/shared/format";
import { ListingCard } from "@/components/public/listing-card";
import { SearchForm } from "@/components/public/search-form";
import { CollapsibleFilters } from "@/components/ui/collapsible-filters";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Pagination } from "@/components/ui/pagination";

export const metadata: Metadata = { title: "Annonces · New Bridge Real Estate" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ListingsPage({ searchParams }: { searchParams: SearchParams }) {
  const query = parseSearchParams(await searchParams);
  const deps = getDeps();
  const [results, agency] = await Promise.all([searchListings(deps, query), deps.agency.get()]);

  const filtered = hasAnyFilter(query.filters);
  const askAgent = whatsappLink(
    agency.whatsapp,
    filtered ? `Bonjour, je cherche : ${describeFilters(query.filters)}` : "Bonjour, je cherche un bien :",
  );

  return (
    <div className="mx-auto max-w-[1200px] px-space-md py-space-lg lg:px-gutter-desktop">
      <CollapsibleFilters activeCount={Object.values(query.filters).filter((value) => value !== undefined).length} label="Filtrer la recherche">
        <SearchForm filters={query.filters} sort={query.sort} variant="full" />
      </CollapsibleFilters>

      <div className="mt-space-lg flex flex-wrap items-center justify-between gap-space-md">
        <div>
          <h1 className="font-display text-[22px] font-semibold text-on-surface">{pluralize(results.total, "bien trouvé", "biens trouvés")}</h1>
          {filtered && <p className="font-body-sm text-body-sm text-on-surface-variant">{describeFilters(query.filters)}</p>}
        </div>
        <ButtonLink href={askAgent} variant="secondary">
          <Icon name="chat" className="text-[20px]" />
          Demander à un agent
        </ButtonLink>
      </div>

      <div className="mt-space-md">
        {results.items.length === 0 ? (
          <EmptyState
            icon="search_off"
            title="Aucun bien ne correspond"
            description="Élargissez votre budget ou choisissez une autre ville. Vous pouvez aussi nous écrire sur WhatsApp : un agent vous prévient dès qu'un bien correspondant arrive."
            action={<ButtonLink href="/annonces" variant="secondary">Voir toutes les annonces</ButtonLink>}
          />
        ) : (
          <div className="grid gap-space-lg sm:grid-cols-2 lg:grid-cols-3">
            {results.items.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
      </div>

      <Pagination
        page={results.page}
        total={results.total}
        pageSize={results.pageSize}
        hrefFor={(page) => searchHref(query.filters, { sort: query.sort, page })}
      />
    </div>
  );
}
