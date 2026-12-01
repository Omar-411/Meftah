"use client";

import { useState, type ReactNode } from "react";
import type { CityCount } from "@/application/ports";
import { PROPERTY_TYPE_PHRASES, type PropertyType, type TransactionType } from "@/domain/listing/catalog";
import { formatAmount } from "@/domain/shared/format";
import { CITIES, GREATER_TUNIS, cityPhrase } from "@/domain/shared/locations";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { CoastMap } from "./coast-map/coast-map";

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

const tokenClass =
  "relative mx-0.5 inline-flex h-[46px] items-center gap-1 rounded-xl border border-white/25 bg-white/[0.08] px-3 align-middle text-on-primary " +
  "shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_2px_8px_rgba(0,0,0,0.15)] transition-colors hover:border-[#7ea5e0] hover:bg-white/[0.14] " +
  "focus-within:border-[#a9c3ea] focus-within:bg-white/[0.16] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-white/50 " +
  "md:h-[62px] md:gap-2 md:px-4";

/** The visible word is the chosen option; the real <select> sits invisibly on top, so the form still works natively. */
function SelectToken({ name, label, value, onChange, children }: { name: string; label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return (
    <span className={tokenClass}>
      <span>{label}</span>
      <Icon name="expand_more" className="text-[22px] text-[#7ea5e0] md:text-[26px]" />
      <select name={name} value={value} onChange={(event) => onChange(event.target.value)} aria-label={label} className={
          // The select itself is invisible, but the opened list inherits its font and colour:
          // reset them so options are dark, normal-sized text instead of the token's white display serif.
          "absolute inset-0 h-full w-full cursor-pointer bg-surface-container-lowest font-body-md text-[15px] font-normal tracking-normal text-on-surface opacity-0 " +
          "[&_optgroup]:font-semibold [&_optgroup]:text-on-surface-variant [&_option]:bg-surface-container-lowest [&_option]:font-normal [&_option]:text-on-surface"
        }>
        {children}
      </select>
    </span>
  );
}

function BudgetToken({ digits, onChange }: { digits: string; onChange: (digits: string) => void }) {
  const shown = digits ? formatAmount(Number(digits)) : "";
  return (
    <span className={tokenClass}>
      <input
        value={shown}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 9))}
        inputMode="numeric"
        placeholder="600 000"
        aria-label="Budget maximum en dinars"
        style={{ width: `${Math.max(shown.length, 7) + 0.5}ch` }}
        className="bg-transparent text-on-primary placeholder:text-on-primary/50 focus:outline-none"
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

  return (
    <form action="/annonces" method="get" className="grid items-center gap-space-xl lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-[56px]">
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-space-lg shadow-[0_20px_50px_rgba(0,0,0,0.18)] md:p-9">
        <p className="mb-space-md inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.06] px-3 py-1 font-label-sm text-label-sm uppercase tracking-wider text-inverse-primary">
          <Icon name="search" className="text-[16px]" />
          Votre recherche
        </p>
        <h1 className="sr-only">Trouvez le bien qui vous ressemble, de La Marsa à Hammamet</h1>
        <p className="font-display text-[28px] font-medium leading-[54px] tracking-tight text-inverse-primary/80 md:text-[44px] md:leading-[78px]">
          Je veux{" "}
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
          pour <BudgetToken digits={budget} onChange={setBudget} /> TND au plus.
        </p>

        <div className="mt-space-lg flex flex-col gap-space-sm border-t border-white/10 pt-space-lg md:mt-[30px] md:flex-row md:items-center md:gap-space-md">
          <Button type="submit" variant="light" size="lg" className="h-14 w-full rounded-xl px-7 md:w-auto">
            Voir les biens
            <Icon name="arrow_forward" className="text-[22px]" />
          </Button>
          <a
            href={whatsappHref}
            className="inline-flex h-14 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/[0.05] px-5 font-label-md text-label-md font-semibold text-on-primary/90 transition-colors hover:border-white/50 hover:bg-white/[0.12] hover:text-on-primary"
          >
            <Icon name="chat" className="text-[20px]" />
            Décrire ma recherche sur WhatsApp
          </a>
        </div>
      </div>

      <CoastMap counts={counts} cityId={cityId} onCityChange={setCityId} />
    </form>
  );
}
