"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { CityCount } from "@/application/ports";
import { PROPERTY_TYPE_PHRASES, type PropertyType, type TransactionType } from "@/domain/listing/catalog";
import { formatAmount, pluralize } from "@/domain/shared/format";
import { CITIES, GREATER_TUNIS, cityPhrase } from "@/domain/shared/locations";
import { Button } from "@/components/ui/button";
import { Dropdown } from "@/components/ui/dropdown";
import { Icon } from "@/components/ui/icon";
import { CoastMap } from "./coast-map/coast-map";
import { countsMatching } from "./coast-map/model";
import { FilterForm } from "@/components/ui/filter-form";

interface Option {
  readonly value: string;
  readonly label: string;
}

const TRANSACTION_OPTIONS: readonly Option[] = [
  { value: "", label: "acheter ou louer" },
  { value: "sale", label: "acheter" },
  { value: "rent", label: "louer" },
];

const PROPERTY_OPTIONS: readonly Option[] = [
  { value: "", label: "un bien" },
  ...Object.entries(PROPERTY_TYPE_PHRASES).map(([value, label]) => ({ value, label })),
];

/** A blank in the sentence: a glass chip with an accent underline, brighter once the visitor has filled it in. */
const tokenClass = (filled: boolean) =>
  "group/token relative inline-flex h-[42px] max-w-full items-center gap-1 rounded-xl border px-2.5 align-middle sm:h-[48px] sm:gap-1.5 sm:rounded-2xl sm:px-3.5 not-italic text-on-primary " +
  "shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_24px_-14px_rgba(0,0,0,0.6)] transition-[background-color,border-color,transform] duration-200 " +
  "after:pointer-events-none after:absolute after:inset-x-3 after:bottom-[6px] sm:after:inset-x-4 sm:after:bottom-[7px] after:h-[2px] after:rounded-full after:bg-gradient-to-r after:from-[#7ea5e0] after:to-transparent after:transition-opacity " +
  "hover:-translate-y-px hover:border-[#7ea5e0]/70 hover:bg-white/[0.13] hover:after:opacity-100 motion-reduce:hover:translate-y-0 " +
  "focus-visible:border-[#a9c3ea] focus-visible:bg-white/[0.16] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/50 " +
  "focus-within:border-[#a9c3ea] focus-within:bg-white/[0.16] aria-expanded:border-[#a9c3ea] aria-expanded:bg-white/[0.16] " +
  "md:h-[54px] md:gap-2 md:rounded-[16px] md:px-4 " +
  (filled ? "border-[#7ea5e0]/60 bg-white/[0.13] after:opacity-100" : "border-white/15 bg-white/[0.06] after:opacity-50");

/** The connecting words of the sentence: muted italic serif, so the blanks carry the eye. */
function Joiner({ children }: { children: ReactNode }) {
  return <span className="italic text-inverse-primary/70">{children}</span>;
}

/** A blank of the sentence is the app dropdown, dressed as a token: the menu, keyboard and form value come from Dropdown. */
function SelectToken({ name, label, value, onChange, children }: { name: string; label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return (
    <Dropdown
      name={name}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-label={label}
      className="mx-0.5 max-w-full"
      triggerClassName={tokenClass(value !== "")}
      menuClassName="text-[15px]"
      icon={
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 sm:h-6 sm:w-6 text-[#a9c3ea] transition-transform duration-200 group-hover/token:translate-y-0.5 group-aria-expanded/token:rotate-180 md:h-7 md:w-7">
          <Icon name="expand_more" className="text-[16px] sm:text-[18px] md:text-[20px]" />
        </span>
      }
    >
      {children}
    </Dropdown>
  );
}

function BudgetToken({ digits, onChange }: { digits: string; onChange: (digits: string) => void }) {
  const shown = digits ? formatAmount(Number(digits)) : "";
  return (
    <span className={`${tokenClass(digits !== "")} mx-0.5`}>
      <input
        value={shown}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 9))}
        inputMode="numeric"
        placeholder="600 000"
        aria-label="Budget maximum en dinars"
        style={{ width: `${Math.max(shown.length, 7) + 0.5}ch` }}
        className="bg-transparent text-on-primary placeholder:text-on-primary/35 focus:outline-none"
      />
      <input type="hidden" name="prixMax" value={digits} />
    </span>
  );
}

interface HomeSearchProps {
  counts: readonly CityCount[];
  whatsappHref: string;
}

/**
 * The home search reads as a sentence ("Je veux acheter une villa à La Marsa pour 600 000 TND au plus"),
 * and the coast map is the second way to fill in the same blank. Plain GET form: the URL stays the source of truth.
 */
export function HomeSearch({ counts, whatsappHref }: HomeSearchProps) {
  const [transaction, setTransaction] = useState<"" | TransactionType>("");
  const [propertyType, setPropertyType] = useState<"" | PropertyType>("");
  const [cityId, setCityId] = useState("");
  const [budget, setBudget] = useState("");

  const labelOf = (options: readonly Option[], value: string) => options.find((option) => option.value === value)?.label ?? options[0]!.label;
  const city = CITIES.find((entry) => entry.id === cityId);
  const regions = [...new Set(CITIES.map((entry) => entry.region))];
  const regionOrder = [GREATER_TUNIS, ...regions.filter((region) => region !== GREATER_TUNIS)];
  const total = counts.reduce((sum, entry) => sum + entry.count, 0);
  const areas = counts.filter((entry) => entry.count > 0).length;
  // The map follows the sentence: picking "louer" or "un terrain" leaves only the areas (and counts) that match.
  const mapCounts = useMemo(() => countsMatching(counts, { transaction, propertyType }), [counts, transaction, propertyType]);

  return (
    <FilterForm action="/annonces" live={false} className="grid grid-cols-[minmax(0,1fr)] items-center gap-space-xl lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-[64px]">
      <div
        className={
          "relative rounded-[28px] border border-white/10 bg-gradient-to-b from-white/[0.08] to-white/[0.02] p-5 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.6)] backdrop-blur-sm sm:p-space-lg md:p-8 " +
          "before:pointer-events-none before:absolute before:inset-x-10 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/40 before:to-transparent"
        }
      >
        <div className="mb-space-lg flex flex-wrap items-center justify-between gap-3">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 font-label-sm text-label-sm uppercase tracking-[0.14em] text-inverse-primary">
            <Icon name="search" className="text-[16px]" />
            Votre recherche
          </p>
          {total > 0 && (
            <p className="inline-flex items-center gap-2 font-label-md text-label-md text-on-primary/70">
              <span className="relative flex h-2 w-2" aria-hidden>
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              <span>
                <strong className="font-semibold text-on-primary">{formatAmount(total)}</strong> biens en ligne · {pluralize(areas, "zone")}
              </span>
            </p>
          )}
        </div>
        <h1 className="sr-only">Trouvez le bien qui vous ressemble, de La Marsa à Hammamet</h1>
        <p className="font-display text-[23px] font-medium leading-[52px] tracking-[-0.02em] text-on-primary min-[400px]:text-[26px] min-[400px]:leading-[56px] sm:text-[28px] sm:leading-[56px] md:text-[36px] md:leading-[68px]">
          <Joiner>Je veux</Joiner>{" "}
          <SelectToken name="type" label={labelOf(TRANSACTION_OPTIONS, transaction)} value={transaction} onChange={(value) => setTransaction(value as "" | TransactionType)}>
            {TRANSACTION_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectToken>{" "}
          <SelectToken name="bien" label={labelOf(PROPERTY_OPTIONS, propertyType)} value={propertyType} onChange={(value) => setPropertyType(value as "" | PropertyType)}>
            {PROPERTY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectToken>{" "}
          <SelectToken name="ville" label={city ? cityPhrase(city) : "partout"} value={cityId} onChange={setCityId}>
            <option value="">partout</option>
            {regionOrder.map((region) => (
              <optgroup key={region} label={region}>
                {CITIES.filter((entry) => entry.region === region).map((entry) => (
                  <option key={entry.id} value={entry.id}>{cityPhrase(entry)}</option>
                ))}
              </optgroup>
            ))}
          </SelectToken>{" "}
          <Joiner>pour</Joiner> <BudgetToken digits={budget} onChange={setBudget} /> <Joiner>TND au plus.</Joiner>
        </p>

        <div className="mt-space-md flex flex-col gap-space-sm border-t border-white/10 pt-space-md md:mt-6 md:flex-row md:items-center md:gap-space-md">
          <Button type="submit" variant="light" size="lg" className="group h-12 w-full rounded-2xl px-6 md:w-auto">
            Voir les biens
            <Icon name="arrow_forward" className="text-[22px] transition-transform duration-200 group-hover:translate-x-1 motion-reduce:group-hover:translate-x-0" />
          </Button>
          <a
            href={whatsappHref}
            className="group inline-flex min-h-12 items-center justify-center gap-2.5 rounded-2xl border border-white/15 bg-white/[0.04] py-2 pl-2.5 pr-4 text-left sm:pr-5 font-label-md text-label-md font-semibold text-on-primary/90 transition-colors hover:border-[#25D366]/60 hover:bg-white/[0.1] hover:text-on-primary"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#25D366]/15 text-[#4ade80] transition-colors group-hover:bg-[#25D366]/25">
              <Icon name="chat" className="text-[20px]" />
            </span>
            Décrire ma recherche sur WhatsApp
          </a>
        </div>
      </div>

      <CoastMap counts={mapCounts} cityId={cityId} onCityChange={setCityId} />
    </FilterForm>
  );
}
