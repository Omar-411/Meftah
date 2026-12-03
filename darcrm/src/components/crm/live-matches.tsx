"use client";

import { useEffect, useMemo, useState } from "react";
import type { MatchableListing } from "@/application/crm/types";
import { describeCriteria, type LeadSearch } from "@/domain/lead/criteria";
import { leadTemperature, phoneKey, type SearchCriteria } from "@/domain/lead/lead";
import { hasCriteria, rankMatches, STRONG_MATCH_SCORE, wideningSuggestions, type MatchResult } from "@/domain/matching/matching";
import { formatAmount, pluralize, whatsappLink } from "@/domain/shared/format";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { ListingThumb } from "./listing-thumb";
import { TemperatureBadge } from "./badges";

interface Props {
  readonly listings: readonly MatchableListing[];
  readonly search: LeadSearch;
  /** A widening suggestion was clicked: the parent applies the wider criteria. */
  readonly onWiden: (criteria: SearchCriteria) => void;
  readonly selected: readonly string[];
  readonly onSelectedChange: (ids: string[]) => void;
  readonly clientName: string;
  readonly phone: string;
  /** Called when the agent opens WhatsApp with the selection (refs of the listings sent). */
  readonly onSent: (refs: string[]) => void;
  /** Refs already sent, shown as such. */
  readonly sentRefs?: readonly string[];
  readonly className?: string;
}

const MAX_SHOWN = 40;

function selectionMessage(clientName: string, picked: readonly MatchableListing[], origin: string): string {
  const firstName = clientName.trim().split(/\s+/)[0] ?? "";
  const many = picked.length > 1;
  const lines = picked.map((listing) => {
    const price = `${formatAmount(listing.price)} TND${listing.transaction === "rent" ? "/mois" : ""}`;
    return `• ${listing.title} (${listing.cityLabel}) – ${price}\n  ${origin}/annonces/${listing.slug}`;
  });
  return [
    `Bonjour${firstName ? ` ${firstName}` : ""}, suite à notre échange, voici ${many ? `${picked.length} biens qui correspondent` : "un bien qui correspond"} à votre recherche :`,
    "",
    ...lines,
    "",
    `Dites-moi ${many ? "lesquels vous souhaitez" : "si vous souhaitez le"} visiter.`,
  ].join("\n");
}

/** Listings scored in the browser on every click, with what fits, what does not, and what to propose to widen. */
export function LiveMatches({ listings, search, onWiden, selected, onSelectedChange, clientName, phone, onSent, sentRefs = [], className }: Props) {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  const { criteria } = search;
  const active = hasCriteria(criteria);
  const byId = useMemo(() => new Map(listings.map((listing) => [listing.id, listing])), [listings]);
  const matches = useMemo(
    () => (active ? rankMatches(criteria, listings).flatMap((match) => (byId.has(match.listingId) ? [{ match, listing: byId.get(match.listingId)! }] : [])) : []),
    [active, criteria, listings, byId],
  );
  const widen = useMemo(() => (active ? wideningSuggestions(criteria, listings) : []), [active, criteria, listings]);
  const strong = matches.filter(({ match }) => match.score >= STRONG_MATCH_SCORE).length;
  const picked = matches.filter(({ listing }) => selected.includes(listing.id)).map(({ listing }) => listing);
  const canSend = picked.length > 0 && phoneKey(phone) !== "";
  const temperature = leadTemperature(search);

  const toggle = (id: string) => onSelectedChange(selected.includes(id) ? selected.filter((value) => value !== id) : [...selected, id]);

  return (
    <section aria-label="Biens correspondants" className={cn("card min-w-0 p-space-lg", className)}>
      <div className="flex flex-wrap items-start justify-between gap-space-sm">
        <p className="flex items-baseline gap-space-sm">
          <span className="font-display text-[40px] font-semibold leading-none tabular-nums text-primary" aria-live="polite">
            {strong}
          </span>
          <span className="font-label-md text-label-md text-on-surface">
            {strong > 1 ? "biens très proches" : "bien très proche"}
            {matches.length > strong && <span className="block font-label-sm text-label-sm text-on-surface-variant">et {pluralize(matches.length - strong, "autre piste", "autres pistes")}</span>}
          </span>
        </p>
        <TemperatureBadge temperature={temperature} />
      </div>
      <p className="mt-space-sm font-body-sm text-body-sm text-on-surface-variant">{describeCriteria(criteria)}</p>

      <div className="-mx-space-sm mt-space-md border-t border-outline-variant/30 pt-space-sm">
        {!active ? (
          <p className="px-space-sm py-space-lg text-center font-body-md text-body-md text-on-surface-variant">
            <Icon name="touch_app" className="mb-1 block text-[28px] text-outline" />
            Choisissez un type, une zone ou un budget : les biens s&apos;affichent ici au fur et à mesure.
          </p>
        ) : matches.length === 0 ? (
          <p className="px-space-sm py-space-lg text-center font-body-md text-body-md text-on-surface-variant">
            Aucun bien en ligne ne correspond. {widen.length > 0 ? "Proposez au client d'élargir :" : "Notez la recherche : vous serez prévenu dès qu'un bien correspond."}
          </p>
        ) : (
          <ul className="max-h-[min(460px,55vh)] space-y-0.5 overflow-y-auto">
            {matches.slice(0, MAX_SHOWN).map(({ match, listing }) => (
              <MatchRow key={listing.id} listing={listing} match={match} checked={selected.includes(listing.id)} sent={sentRefs.includes(listing.ref)} onToggle={() => toggle(listing.id)} />
            ))}
            {matches.length > MAX_SHOWN && (
              <li className="px-space-sm py-space-xs font-label-sm text-label-sm text-on-surface-variant">+ {matches.length - MAX_SHOWN} autres, précisez la recherche.</li>
            )}
          </ul>
        )}
      </div>

      {widen.length > 0 && (
        <div className="mt-space-sm border-t border-outline-variant/30 pt-space-sm">
          <p className="mb-space-xs font-label-sm text-label-sm font-semibold text-on-surface-variant">Proposer d&apos;élargir</p>
          <div className="flex flex-wrap gap-space-xs">
            {widen.map((suggestion) => (
              <button
                key={suggestion.label}
                type="button"
                onClick={() => onWiden(suggestion.criteria)}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-action-line px-space-sm py-1 font-label-md text-label-md text-action transition-colors hover:bg-action-soft"
              >
                {suggestion.label}
                <span className="rounded-full bg-action-soft px-1.5 font-label-sm text-label-sm font-semibold">+{suggestion.gain}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {matches.length > 0 && (
        <div className="mt-space-md border-t border-outline-variant/30 pt-space-md">
          <div className="flex flex-wrap items-center justify-between gap-space-sm">
            <p className="font-label-md text-label-md text-on-surface">
              {picked.length === 0 ? "Cochez des biens à envoyer au client" : `${pluralize(picked.length, "bien coché", "biens cochés")}`}
            </p>
            {canSend ? (
              <a
                href={whatsappLink(phone, selectionMessage(clientName, picked, origin))}
                target="_blank"
                rel="noreferrer"
                onClick={() => onSent(picked.map((listing) => listing.ref))}
                className={buttonClass("whatsapp", "sm")}
              >
                <Icon name="chat" className="text-[18px]" />
                Envoyer sur WhatsApp
              </a>
            ) : (
              <Button variant="whatsapp" size="sm" disabled title={picked.length > 0 ? "Saisissez le téléphone du client" : undefined}>
                <Icon name="chat" className="text-[18px]" />
                Envoyer sur WhatsApp
              </Button>
            )}
          </div>
          {picked.length > 0 && (
            <details className="mt-space-sm">
              <summary className="cursor-pointer font-label-sm text-label-sm text-action">Voir le message</summary>
              <p className="mt-space-xs whitespace-pre-line rounded-lg bg-surface-container-low p-space-sm font-body-sm text-body-sm text-on-surface">{selectionMessage(clientName, picked, origin)}</p>
            </details>
          )}
        </div>
      )}
    </section>
  );
}

function MatchRow({ listing, match, checked, sent, onToggle }: { listing: MatchableListing; match: MatchResult; checked: boolean; sent: boolean; onToggle: () => void }) {
  return (
    <li className={cn("flex items-start gap-space-sm rounded-xl px-space-sm py-space-xs transition-colors", checked ? "bg-action-soft" : "hover:bg-surface-container-low")}>
      <input type="checkbox" checked={checked} onChange={onToggle} aria-label={`Sélectionner ${listing.title}`} className="mt-4 h-4 w-4 shrink-0 accent-action" />
      <button type="button" onClick={onToggle} className="shrink-0" tabIndex={-1} aria-hidden>
        <ListingThumb url={listing.photoUrl} alt={listing.photoAlt} className="h-12 w-16" />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-space-xs">
          <p className="truncate font-label-md text-label-md font-semibold text-on-surface">{listing.title}</p>
          <Badge tone={match.score >= STRONG_MATCH_SCORE ? "success" : "info"} className="shrink-0 tabular-nums">
            {match.score}%
          </Badge>
        </div>
        <p className="font-label-sm text-label-sm text-on-surface-variant">
          <a href={`/annonces/${listing.slug}`} target="_blank" rel="noreferrer" className="font-semibold text-action hover:underline">
            {listing.ref}
          </a>{" "}
          · <span className="whitespace-nowrap">{formatAmount(listing.price)} TND{listing.transaction === "rent" ? "/mois" : ""}</span> · {listing.builtArea} m²
          {sent && (
            <span className="ml-1 inline-flex items-center gap-0.5 font-semibold text-action">
              <Icon name="done_all" className="text-[14px]" />
              envoyé
            </span>
          )}
        </p>
        <p className="mt-0.5 flex flex-wrap gap-x-space-sm font-label-sm text-label-sm">
          {match.reasons
            .filter((reason) => reason !== "Légèrement au-dessus du budget")
            .map((reason) => (
              <span key={reason} className="text-action">
                ✓ {reason}
              </span>
            ))}
          {match.misses.map((miss) => (
            <span key={miss} className="text-error">
              ✗ {miss}
            </span>
          ))}
        </p>
      </div>
    </li>
  );
}
