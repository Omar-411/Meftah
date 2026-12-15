import { PROPERTY_TYPE_LABELS, ROOMS_OPTIONS, roomsLabel } from "@/domain/listing/catalog";
import type { ListingFilters, SortKey } from "@/domain/listing/filters";
import { SORT_LABELS } from "@/domain/listing/filters";
import { CITIES } from "@/domain/shared/locations";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { Field, SelectInput, TextInput } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import Link from "next/link";
import { FilterForm } from "@/components/ui/filter-form";

interface SearchFormProps {
  filters: ListingFilters;
  sort?: SortKey;
  /** "hero" is the compact home-page search; "full" adds budget, rooms and surface. */
  variant: "hero" | "full";
}

/**
 * A plain GET form: the URL is the single source of truth, so every search is shareable,
 * bookmarkable and works without client JavaScript.
 */
export function SearchForm({ filters, sort, variant }: SearchFormProps) {
  const full = variant === "full";
  return (
    <FilterForm
      action="/annonces"
      live={false}
      className={
        // Navy panel like the home hero; field labels go light blue, the fields themselves stay white for legibility.
        "relative isolate overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-[#0f2849] to-[#17407c] p-space-md shadow-[0_24px_48px_-24px_rgba(11,31,58,0.7)] ring-1 ring-white/10 md:p-space-lg " +
        "[&_label]:text-[#c9d9f0]"
      }
    >
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 -z-10 h-64 w-64 rounded-full bg-[#2457a6]/40 blur-[90px]" />
      <fieldset className="mb-space-md inline-flex rounded-xl border border-white/10 bg-white/[0.07] p-1">
        <legend className="sr-only">Type de transaction</legend>
        {(["sale", "rent"] as const).map((value) => (
          <label key={value} className="cursor-pointer">
            <input type="radio" name="type" value={value} defaultChecked={filters.transaction === value} className="peer sr-only" />
            <span className="block rounded-lg px-space-lg py-1.5 font-label-md text-label-md text-white/70 transition-all hover:text-white peer-checked:bg-white peer-checked:font-semibold peer-checked:text-primary peer-checked:shadow-md peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-white/70">
              {value === "sale" ? "Acheter" : "Louer"}
            </span>
          </label>
        ))}
        <label className="cursor-pointer">
          <input type="radio" name="type" value="" defaultChecked={!filters.transaction} className="peer sr-only" />
          <span className="block rounded-lg px-space-lg py-1.5 font-label-md text-label-md text-white/70 transition-all hover:text-white peer-checked:bg-white peer-checked:font-semibold peer-checked:text-primary peer-checked:shadow-md peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-white/70">
            Tout
          </span>
        </label>
      </fieldset>

      <div className={cn("grid gap-space-md", full ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]")}>
        <Field label="Ville" htmlFor="ville">
          <SelectInput id="ville" name="ville" defaultValue={filters.cityId ?? ""}>
            <option value="">Toutes les villes</option>
            {CITIES.map((city) => (
              <option key={city.id} value={city.id}>
                {city.label}
              </option>
            ))}
          </SelectInput>
        </Field>

        <Field label="Type de bien" htmlFor="bien">
          <SelectInput id="bien" name="bien" defaultValue={filters.propertyType ?? ""}>
            <option value="">Tous les biens</option>
            {Object.entries(PROPERTY_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectInput>
        </Field>

        <Field label="Budget max (TND)" htmlFor="prixMax">
          <TextInput id="prixMax" name="prixMax" inputMode="numeric" placeholder="Ex. 600000" defaultValue={filters.priceMax ?? ""} />
        </Field>

        {full && (
          <>
            <Field label="Budget min (TND)" htmlFor="prixMin">
              <TextInput id="prixMin" name="prixMin" inputMode="numeric" placeholder="Ex. 200000" defaultValue={filters.priceMin ?? ""} />
            </Field>
            <Field label="Pièces min." htmlFor="pieces">
              <SelectInput id="pieces" name="pieces" defaultValue={filters.minRooms ?? ""}>
                <option value="">Indifférent</option>
                {ROOMS_OPTIONS.map((rooms) => (
                  <option key={rooms} value={rooms}>
                    {roomsLabel(rooms)} et +
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Surface min. (m²)" htmlFor="surface">
              <TextInput id="surface" name="surface" inputMode="numeric" placeholder="Ex. 100" defaultValue={filters.minArea ?? ""} />
            </Field>
            <Field label="Ameublement (location)" htmlFor="meuble">
              <SelectInput id="meuble" name="meuble" defaultValue={filters.furnished === undefined ? "" : filters.furnished ? "oui" : "non"}>
                <option value="">Indifférent</option>
                <option value="oui">Meublé</option>
                <option value="non">Non meublé</option>
              </SelectInput>
            </Field>
            <Field label="Trier par" htmlFor="tri">
              <SelectInput id="tri" name="tri" defaultValue={sort ?? "recent"}>
                {Object.entries(SORT_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectInput>
            </Field>
          </>
        )}

        <div className={cn("flex items-end gap-space-sm", full && "sm:col-span-2 lg:col-span-4 lg:justify-end")}>
          {full && (
            <Link href="/annonces" className="inline-flex h-10 items-center gap-1 px-space-md font-label-md text-label-md text-white/70 transition-colors hover:text-white">
              <Icon name="restart_alt" className="text-[18px]" />
              Réinitialiser
            </Link>
          )}
          <Button type="submit" variant="light" size="md" className="group min-w-0 flex-1 px-space-xl sm:flex-none">
            <Icon name="search" className="text-[20px]" />
            Rechercher
          </Button>
        </div>
      </div>
    </FilterForm>
  );
}
