"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { applyQuickEntry, formatBudget, parseQuickEntry, typeWord, type LeadSearch, type QuickEntry } from "@/domain/lead/criteria";
import { FINANCING_LABELS, LEAD_FINANCINGS, LEAD_TIMELINES, TIMELINE_LABELS, type SearchCriteria } from "@/domain/lead/lead";
import { AMENITIES, PROPERTY_TYPE_LABELS, ROOMS_OPTIONS, roomsLabel, type PropertyType } from "@/domain/listing/catalog";
import { formatAmount } from "@/domain/shared/format";
import { CITIES, cityLabel, ZONE_GROUPS } from "@/domain/shared/locations";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/icon";
import { inputClass, Segmented } from "@/components/ui/form";

export interface SearchEditorProps {
  readonly search: LeadSearch;
  readonly onChange: (search: LeadSearch) => void;
}

const TYPE_ICONS: Record<PropertyType, string> = { apartment: "apartment", villa: "villa", duplex: "stairs", penthouse: "roofing", land: "landscape", office: "business_center", commercial: "storefront" };
/** Budgets clients say most, as one-click ceilings. */
const BUDGET_PRESETS = { sale: [200_000, 300_000, 500_000, 800_000, 1_200_000, 2_000_000], rent: [1_000, 1_500, 2_500, 4_000, 6_000] } as const;
/** The must-haves clients ask about most; the others are one click away. */
const FIRST_AMENITIES = ["pool", "sea-view", "garden", "parking", "elevator", "terrace"];

const toggle = <T,>(list: readonly T[], value: T): T[] => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

export function Chip({ active, onClick, icon, children, className }: { active: boolean; onClick: () => void; icon?: string; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-space-md py-1.5 font-label-md text-label-md transition-colors",
        active
          ? "border-action bg-action font-semibold text-white shadow-[0_4px_10px_-6px_rgba(36,87,166,0.8)]"
          : "border-outline-variant/70 bg-surface-container-lowest text-on-surface hover:border-action-line hover:bg-action-soft hover:text-action",
        className,
      )}
    >
      {icon && <Icon name={icon} className="text-[18px]" />}
      {children}
    </button>
  );
}

export function SubHeading({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-space-xs mt-space-md flex items-baseline justify-between gap-space-sm first:mt-0">
      <h3 className="font-label-md text-label-md font-semibold text-on-surface">{children}</h3>
      {aside && <span className="font-label-sm text-label-sm text-on-surface-variant">{aside}</span>}
    </div>
  );
}

function patchCriteria(props: SearchEditorProps, patch: Partial<SearchCriteria>) {
  props.onChange({ ...props.search, criteria: { ...props.search.criteria, ...patch } });
}

export function TransactionAndTypes(props: SearchEditorProps) {
  const { criteria } = props.search;
  return (
    <>
      <Segmented
        label="Achat ou location"
        value={criteria.transaction}
        options={[
          { value: "sale", label: "Achat" },
          { value: "rent", label: "Location" },
        ]}
        onChange={(transaction) => transaction !== criteria.transaction && patchCriteria(props, { transaction, budgetMin: undefined, budgetMax: undefined })}
      />
      <SubHeading aside={criteria.propertyTypes.length === 0 ? "tous types" : undefined}>Type de bien</SubHeading>
      <div className="flex flex-wrap gap-space-xs">
        {(Object.keys(PROPERTY_TYPE_LABELS) as PropertyType[]).map((type) => (
          <Chip key={type} active={criteria.propertyTypes.includes(type)} icon={TYPE_ICONS[type]} onClick={() => patchCriteria(props, { propertyTypes: toggle(criteria.propertyTypes, type) })}>
            {PROPERTY_TYPE_LABELS[type]}
          </Chip>
        ))}
      </div>
    </>
  );
}

export function ZonePicker(props: SearchEditorProps) {
  const { cityIds } = props.search.criteria;
  return (
    <>
      <SubHeading aside={cityIds.length === 0 ? "toutes zones" : `${cityIds.length} zone${cityIds.length > 1 ? "s" : ""}`}>Où</SubHeading>
      <div className="mb-space-sm flex flex-wrap gap-space-xs">
        {ZONE_GROUPS.map((group) => {
          const all = group.cityIds.every((id) => cityIds.includes(id));
          return (
            <Chip
              key={group.id}
              active={all}
              icon={all ? "check" : "select_all"}
              onClick={() => patchCriteria(props, { cityIds: all ? cityIds.filter((id) => !group.cityIds.includes(id)) : [...new Set([...cityIds, ...group.cityIds])] })}
            >
              {group.label}
            </Chip>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-space-xs">
        {CITIES.map((city) => (
          <Chip key={city.id} active={cityIds.includes(city.id)} onClick={() => patchCriteria(props, { cityIds: toggle(cityIds, city.id) })}>
            {city.label}
          </Chip>
        ))}
      </div>
    </>
  );
}

function AmountField({ id, label, value, unit, onChange }: { id: string; label: string; value: number | undefined; unit: string; onChange: (value: number | undefined) => void }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block font-label-sm text-label-sm text-on-surface-variant">
        {label}
      </label>
      <div className="relative flex items-center">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          placeholder="—"
          value={value === undefined ? "" : formatAmount(value)}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "");
            onChange(digits ? Number(digits) : undefined);
          }}
          className={cn(inputClass, "pr-14 tabular-nums")}
        />
        <span className="pointer-events-none absolute right-3 font-label-sm text-label-sm font-semibold text-on-surface-variant">{unit}</span>
      </div>
    </div>
  );
}

export function BudgetPicker(props: SearchEditorProps) {
  const { criteria } = props.search;
  const unit = criteria.transaction === "rent" ? "TND/m" : "TND";
  const presets = BUDGET_PRESETS[criteria.transaction];
  const minAboveMax = criteria.budgetMin !== undefined && criteria.budgetMax !== undefined && criteria.budgetMin > criteria.budgetMax;
  return (
    <>
      <SubHeading aside={criteria.transaction === "rent" ? "loyer mensuel" : undefined}>Budget</SubHeading>
      <div className="grid grid-cols-2 gap-space-sm">
        <AmountField id="search-budget-min" label="Minimum" value={criteria.budgetMin} unit={unit} onChange={(budgetMin) => patchCriteria(props, { budgetMin })} />
        <AmountField id="search-budget-max" label="Maximum" value={criteria.budgetMax} unit={unit} onChange={(budgetMax) => patchCriteria(props, { budgetMax })} />
      </div>
      {minAboveMax && <p className="mt-1 font-label-sm text-label-sm text-error">Le minimum dépasse le maximum : il sera ignoré.</p>}
      <div className="mt-space-sm flex flex-wrap gap-space-xs">
        {presets.map((amount) => (
          <Chip key={amount} active={criteria.budgetMax === amount} onClick={() => patchCriteria(props, { budgetMax: criteria.budgetMax === amount ? undefined : amount })}>
            ≤ {formatBudget(amount)}
          </Chip>
        ))}
        {criteria.budgetMax !== undefined && (
          <Chip
            active={false}
            icon="unfold_more"
            onClick={() =>
              patchCriteria(props, {
                budgetMin: criteria.budgetMin === undefined ? undefined : Math.round(criteria.budgetMin * 0.9),
                budgetMax: Math.round(criteria.budgetMax! * 1.1),
              })
            }
          >
            Marge ±10 %
          </Chip>
        )}
      </div>
    </>
  );
}

export function SizeAndMustHaves(props: SearchEditorProps) {
  const { criteria } = props.search;
  const amenityIds = criteria.amenityIds ?? [];
  const [showAll, setShowAll] = useState(() => amenityIds.some((id) => !FIRST_AMENITIES.includes(id)));
  const shown = showAll ? AMENITIES : AMENITIES.filter((amenity) => FIRST_AMENITIES.includes(amenity.id));
  return (
    <>
      <SubHeading aside="minimum">Pièces</SubHeading>
      <div className="flex flex-wrap items-center gap-space-xs">
        {ROOMS_OPTIONS.map((rooms) => (
          <Chip key={rooms} active={criteria.minRooms === rooms} onClick={() => patchCriteria(props, { minRooms: criteria.minRooms === rooms ? undefined : rooms })}>
            {roomsLabel(rooms)}
            {rooms === ROOMS_OPTIONS[ROOMS_OPTIONS.length - 1] ? " et +" : ""}
          </Chip>
        ))}
        <label className="ml-auto flex items-center gap-space-xs font-label-sm text-label-sm text-on-surface-variant">
          Surface min.
          <span className="relative flex items-center">
            <input
              type="text"
              inputMode="numeric"
              placeholder="—"
              value={criteria.minArea ?? ""}
              onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, "").slice(0, 5);
                patchCriteria(props, { minArea: digits ? Number(digits) : undefined });
              }}
              className={cn(inputClass, "h-9 w-24 pr-9 tabular-nums")}
            />
            <span className="pointer-events-none absolute right-2.5 font-label-sm text-label-sm">m²</span>
          </span>
        </label>
      </div>
      <SubHeading aside="un bien sans eux perd des points">Indispensables</SubHeading>
      <div className="flex flex-wrap gap-space-xs">
        {shown.map((amenity) => (
          <Chip key={amenity.id} active={amenityIds.includes(amenity.id)} icon={amenity.icon} onClick={() => patchCriteria(props, { amenityIds: toggle(amenityIds, amenity.id) })}>
            {amenity.label}
          </Chip>
        ))}
        {!showAll && (
          <button type="button" onClick={() => setShowAll(true)} className="rounded-full px-space-sm py-1.5 font-label-md text-label-md font-semibold text-action hover:bg-action-soft">
            + {AMENITIES.length - shown.length} autres
          </button>
        )}
      </div>
    </>
  );
}

export function Qualification(props: SearchEditorProps) {
  const { search, onChange } = props;
  return (
    <>
      <SubHeading>Délai</SubHeading>
      <div className="flex flex-wrap gap-space-xs">
        {LEAD_TIMELINES.map((timeline) => (
          <Chip key={timeline} active={search.timeline === timeline} onClick={() => onChange({ ...search, timeline: search.timeline === timeline ? null : timeline })}>
            {TIMELINE_LABELS[timeline]}
          </Chip>
        ))}
      </div>
      {search.criteria.transaction === "sale" && (
        <>
          <SubHeading>Financement</SubHeading>
          <div className="flex flex-wrap gap-space-xs">
            {LEAD_FINANCINGS.map((financing) => (
              <Chip key={financing} active={search.financing === financing} onClick={() => onChange({ ...search, financing: search.financing === financing ? null : financing })}>
                {FINANCING_LABELS[financing]}
              </Chip>
            ))}
          </div>
        </>
      )}
    </>
  );
}

export function MatchAlertsToggle({ search, onChange }: SearchEditorProps) {
  return (
    <label className="flex cursor-pointer items-start gap-space-sm rounded-lg bg-surface-container-low px-space-md py-space-sm">
      <input type="checkbox" checked={search.matchAlerts} onChange={(event) => onChange({ ...search, matchAlerts: event.target.checked })} className="mt-0.5 h-4 w-4 accent-action" />
      <span>
        <span className="block font-label-md text-label-md font-semibold text-on-surface">Me prévenir des nouveaux biens</span>
        <span className="block font-body-sm text-body-sm text-on-surface-variant">Une notification dès qu&apos;un bien mis en ligne correspond à cette recherche.</span>
      </span>
    </label>
  );
}

/** "Compris : achat, villa, La Marsa…": tells the agent what the quick entry picked up. */
function understood(entry: QuickEntry): string[] {
  const parts: string[] = [];
  if (entry.transaction) parts.push(entry.transaction === "rent" ? "location" : "achat");
  entry.propertyTypes?.forEach((type) => parts.push(typeWord(type)));
  if (entry.minRooms) parts.push(roomsLabel(entry.minRooms));
  entry.cityIds?.forEach((id) => parts.push(cityLabel(id)));
  if (entry.budgetMin !== undefined && entry.budgetMax !== undefined) parts.push(`${formatBudget(entry.budgetMin)} – ${formatBudget(entry.budgetMax)}`);
  else if (entry.budgetMax !== undefined) parts.push(`≤ ${formatBudget(entry.budgetMax)}`);
  else if (entry.budgetMin !== undefined) parts.push(`≥ ${formatBudget(entry.budgetMin)}`);
  if (entry.minArea) parts.push(`${entry.minArea} m²`);
  entry.amenityIds?.forEach((id) => parts.push(AMENITIES.find((amenity) => amenity.id === id)?.label.toLowerCase() ?? id));
  if (entry.timeline) parts.push(TIMELINE_LABELS[entry.timeline].toLowerCase());
  if (entry.financing) parts.push(FINANCING_LABELS[entry.financing].toLowerCase());
  return parts;
}

/** Only what changed since the last reading, so a chip the agent clicked by hand is not overwritten by older words. */
function changedKeys(previous: QuickEntry, next: QuickEntry): QuickEntry {
  const changed: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(next)) {
    if (JSON.stringify(previous[key as keyof QuickEntry]) !== JSON.stringify(value)) changed[key] = value;
  }
  if ("budgetMin" in changed || "budgetMax" in changed) {
    changed.budgetMin = next.budgetMin;
    changed.budgetMax = next.budgetMax;
  }
  return changed as QuickEntry;
}

/** The agent types what the client says, in their own words; the chips below fill themselves. */
export function QuickEntryBox({ search, onChange }: SearchEditorProps) {
  const [text, setText] = useState("");
  const [parsed, setParsed] = useState<QuickEntry>({});
  const latest = useRef({ search, onChange });
  latest.current = { search, onChange };

  useEffect(() => {
    const timer = setTimeout(() => {
      const entry = parseQuickEntry(text);
      const delta = changedKeys(parsed, entry);
      setParsed(entry);
      if (Object.keys(delta).length > 0) latest.current.onChange(applyQuickEntry(latest.current.search, delta));
    }, 350);
    return () => clearTimeout(timer);
  }, [text]);

  const parts = understood(parsed);
  return (
    <div>
      <label htmlFor="quick-entry" className="sr-only">
        Saisie rapide
      </label>
      <textarea
        id="quick-entry"
        rows={2}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="ex. villa S+4 la marsa ou gammarth entre 700 et 900 mille, piscine, crédit accordé"
        className={cn(inputClass, "h-auto min-h-16 resize-y py-2 leading-relaxed")}
      />
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 font-label-sm text-label-sm text-on-surface-variant">
        {parts.length > 0 ? (
          <>
            <Icon name="check_circle" className="text-[16px] text-action" />
            Compris :
            {parts.map((part) => (
              <span key={part} className="rounded-full bg-action-soft px-2 py-0.5 font-semibold text-action">
                {part}
              </span>
            ))}
          </>
        ) : (
          "Type, zones, budget (« 800 mille », « 2 500 dt »), S+3, piscine, « urgent », « crédit accordé »… Les boutons se cochent tout seuls."
        )}
      </p>
    </div>
  );
}
