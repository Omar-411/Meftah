"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { createLeadAction, findDuplicateLeadsAction } from "@/app/actions/crm";
import type { DuplicateLead } from "@/application/crm/leads";
import type { MatchableListing } from "@/application/crm/types";
import type { LeadSearch } from "@/domain/lead/criteria";
import { EMPTY_CRITERIA, phoneKey, SOURCE_ICONS, SOURCE_LABELS, STAGE_LABELS, type LeadSource } from "@/domain/lead/lead";
import { hasCriteria, rankMatches, STRONG_MATCH_SCORE } from "@/domain/matching/matching";
import { formatLongDateFr, pluralize } from "@/domain/shared/format";
import { IDLE } from "@/lib/form-state";
import { Field, FormMessage, SectionCard, SelectInput, TextInput, Textarea } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { SubmitButton } from "@/components/ui/submit-button";
import { BudgetPicker, Chip, MatchAlertsToggle, Qualification, QuickEntryBox, SizeAndMustHaves, SubHeading, TransactionAndTypes, ZonePicker } from "./lead-search-editor";
import { LiveMatches } from "./live-matches";

const SOURCES: readonly LeadSource[] = ["phone", "whatsapp", "referral", "portal", "manual"];

const FOLLOW_UPS = [
  { value: "tomorrow", label: "Rappeler demain", icon: "call" },
  { value: "in_3_days", label: "Dans 3 jours", icon: "call" },
  { value: "next_week", label: "Dans une semaine", icon: "call" },
  { value: "visit", label: "Planifier une visite", icon: "home_work" },
  { value: "none", label: "Rien pour l'instant", icon: "do_not_disturb_on" },
] as const;
type FollowUp = (typeof FOLLOW_UPS)[number]["value"];

const FOLLOW_UP_HINTS: Record<FollowUp, string> = {
  tomorrow: "Une tâche « Rappeler » sera ajoutée pour demain.",
  in_3_days: "Une tâche « Rappeler » sera ajoutée dans 3 jours.",
  next_week: "Une tâche « Rappeler » sera ajoutée dans une semaine.",
  visit: "Vous arrivez sur l'agenda, avec le client déjà choisi.",
  none: "",
};

interface Props {
  readonly listings: readonly MatchableListing[];
  readonly listingOptions: ReadonlyArray<{ id: string; label: string }>;
}

/**
 * The new-prospect page, used during the call: contact, what the client wants, and the matching listings
 * re-ranked on every click, so the agent can answer on the phone and plan the next step before hanging up.
 */
export function CallSheet({ listings, listingOptions }: Props) {
  const [state, action] = useActionState(createLeadAction, IDLE);
  const errors = state.fields ?? {};

  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [source, setSource] = useState<LeadSource>("phone");
  const [listingId, setListingId] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState<LeadSearch>({ criteria: EMPTY_CRITERIA, timeline: null, financing: null, matchAlerts: true });
  const [selected, setSelected] = useState<string[]>([]);
  const [sentRefs, setSentRefs] = useState<string[]>([]);
  const [followUp, setFollowUp] = useState<FollowUp>("tomorrow");
  const [duplicates, setDuplicates] = useState<DuplicateLead[]>([]);

  const key = phoneKey(phone);
  useEffect(() => {
    if (!key) {
      setDuplicates([]);
      return;
    }
    let current = true;
    const timer = setTimeout(() => {
      findDuplicateLeadsAction(key).then((found) => current && setDuplicates(found));
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [key]);

  // A visit needs a property: the first ticked listing is suggested if none was chosen as "bien concerné".
  const visitListingId = listingId || selected[0] || "";
  const payload = JSON.stringify({
    fullName,
    phone,
    email,
    source,
    message,
    listingId: followUp === "visit" ? visitListingId : listingId,
    search,
    followUp,
    sentListingRefs: sentRefs,
  });

  const matchesPanel = (
    <LiveMatches
      listings={listings}
      search={search}
      onWiden={(criteria) => setSearch({ ...search, criteria })}
      selected={selected}
      onSelectedChange={setSelected}
      clientName={fullName}
      phone={phone}
      sentRefs={sentRefs}
      onSent={(refs) => setSentRefs((previous) => [...new Set([...previous, ...refs])])}
    />
  );

  return (
    <form action={action} className="grid gap-space-lg lg:grid-cols-[minmax(0,1fr)_minmax(340px,420px)] lg:items-start">
      <input type="hidden" name="payload" value={payload} />

      <div className="min-w-0 space-y-space-lg">
        <section className="rounded-2xl border border-action-line/50 bg-action-soft/60 p-space-lg">
          <div className="mb-space-sm flex items-center gap-space-sm">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-lowest text-action">
              <Icon name="bolt" className="text-[20px]" />
            </span>
            <div>
              <h2 className="font-headline-sm text-headline-sm text-on-surface">Saisie rapide</h2>
              <p className="font-body-sm text-body-sm text-on-surface-variant">Tapez ce que dit le client, comme il le dit.</p>
            </div>
          </div>
          <QuickEntryBox search={search} onChange={setSearch} />
        </section>

        <SectionCard icon="contact_phone" title="Contact">
          <div className="grid gap-space-md sm:grid-cols-2">
            <Field label="Téléphone" htmlFor="phone" error={errors.phone} hint="Vérifié en direct : un client déjà connu est signalé.">
              <TextInput id="phone" type="tel" inputMode="tel" autoComplete="off" autoFocus placeholder="98 123 456" value={phone} onChange={(event) => setPhone(event.target.value)} error={errors.phone} />
            </Field>
            <Field label="Nom complet" htmlFor="fullName" error={errors.fullName}>
              <TextInput id="fullName" autoComplete="off" value={fullName} onChange={(event) => setFullName(event.target.value)} error={errors.fullName} />
            </Field>
          </div>
          {duplicates.length > 0 && <DuplicateWarning duplicates={duplicates} />}

          <SubHeading>Source</SubHeading>
          <div className="flex flex-wrap gap-space-xs">
            {SOURCES.map((value) => (
              <Chip key={value} active={source === value} icon={SOURCE_ICONS[value]} onClick={() => setSource(value)}>
                {SOURCE_LABELS[value]}
              </Chip>
            ))}
          </div>

          <div className="mt-space-md grid gap-space-md sm:grid-cols-2">
            <Field label="E-mail (facultatif)" htmlFor="email">
              <TextInput id="email" type="email" autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} />
            </Field>
            <Field label="Appelle pour un bien précis ?" htmlFor="listingId">
              <SelectInput id="listingId" value={listingId} onChange={(event) => setListingId(event.target.value)} searchable>
                <option value="">Non, recherche générale</option>
                {listingOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </SelectInput>
            </Field>
          </div>
        </SectionCard>

        <div className="sticky top-16 z-10 -mx-space-md flex items-center justify-between gap-space-sm bg-primary px-space-md py-space-sm text-on-primary shadow-md lg:hidden">
          <LiveCountLabel listings={listings} search={search} />
          <a href="#biens-correspondants" className="flex items-center gap-1 font-label-md text-label-md font-semibold">
            Voir les biens
            <Icon name="arrow_downward" className="text-[18px]" />
          </a>
        </div>

        <SectionCard icon="manage_search" title="Ce qu'il cherche">
          <TransactionAndTypes search={search} onChange={setSearch} />
          <ZonePicker search={search} onChange={setSearch} />
        </SectionCard>

        <SectionCard icon="payments" title="Budget et taille">
          <BudgetPicker search={search} onChange={setSearch} />
          <SizeAndMustHaves search={search} onChange={setSearch} />
        </SectionCard>

        <SectionCard icon="device_thermostat" title="Sérieux du client" subtitle="Donne la température du prospect pour prioriser vos relances.">
          <Qualification search={search} onChange={setSearch} />
          <div className="mt-space-md">
            <Field label="Notes" htmlFor="message">
              <Textarea id="message" rows={3} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Contraintes, famille, disponibilités pour visiter…" />
            </Field>
          </div>
        </SectionCard>

        <div id="biens-correspondants" className="scroll-mt-28 lg:hidden">
          {matchesPanel}
        </div>

        <SectionCard icon="event_upcoming" title="Prochaine étape">
          <div className="flex flex-wrap gap-space-xs">
            {FOLLOW_UPS.map((option) => (
              <Chip key={option.value} active={followUp === option.value} icon={option.icon} onClick={() => setFollowUp(option.value)}>
                {option.label}
              </Chip>
            ))}
          </div>
          {FOLLOW_UP_HINTS[followUp] && <p className="mt-space-xs font-label-sm text-label-sm text-on-surface-variant">{FOLLOW_UP_HINTS[followUp]}</p>}
          <div className="mt-space-md">
            <MatchAlertsToggle search={search} onChange={setSearch} />
          </div>
          <div className="mt-space-md space-y-space-sm">
            <FormMessage state={state} />
            <div className="flex flex-wrap items-center justify-between gap-space-sm">
              <p className="font-label-sm text-label-sm text-on-surface-variant">
                {source === "phone" ? "L'appel est noté dans le journal du prospect." : "Le prospect vous est assigné."}
                {sentRefs.length > 0 && ` Envoi WhatsApp noté (${sentRefs.length}).`}
              </p>
              <SubmitButton icon="person_add" size="lg">
                Enregistrer le prospect
              </SubmitButton>
            </div>
          </div>
        </SectionCard>
      </div>

      <aside className="hidden min-w-0 lg:sticky lg:top-20 lg:block">{matchesPanel}</aside>
    </form>
  );
}

function DuplicateWarning({ duplicates }: { duplicates: readonly DuplicateLead[] }) {
  return (
    <div role="status" className="mt-space-md flex gap-space-sm rounded-lg bg-tertiary-fixed/70 px-space-md py-space-sm text-on-tertiary-fixed">
      <Icon name="person_search" className="mt-0.5 text-[20px] text-tertiary" />
      <div className="min-w-0 font-body-sm text-body-sm">
        <p className="font-semibold">{duplicates.length > 1 ? "Ce numéro est déjà connu :" : "Ce client est déjà dans le CRM :"}</p>
        <ul className="mt-0.5 space-y-0.5">
          {duplicates.map((lead) => (
            <li key={lead.id}>
              {lead.canOpen ? (
                <Link href={`/crm/prospects/${lead.id}`} className="font-semibold text-action hover:underline">
                  {lead.fullName}
                </Link>
              ) : (
                <span className="font-semibold">{lead.fullName}</span>
              )}{" "}
              · {STAGE_LABELS[lead.stage]} · depuis le {formatLongDateFr(new Date(lead.createdAt))} · suivi par {lead.agentName}
            </li>
          ))}
        </ul>
        <p className="mt-0.5 text-on-surface-variant">
          {duplicates.some((lead) => lead.canOpen) ? "Ouvrez sa fiche pour mettre à jour sa recherche plutôt que de créer un doublon." : "Voyez avec ce collègue avant de créer un doublon."}
        </p>
      </div>
    </div>
  );
}



function LiveCountLabel({ listings, search }: { listings: readonly MatchableListing[]; search: LeadSearch }) {
  if (!hasCriteria(search.criteria)) return <span className="font-label-md text-label-md">Choisissez des critères</span>;
  const strong = rankMatches(search.criteria, listings).filter((match) => match.score >= STRONG_MATCH_SCORE).length;
  return (
    <span className="font-label-md text-label-md font-semibold">
      <Icon name="home_work" className="mr-1 align-[-4px] text-[18px]" />
      {pluralize(strong, "bien très proche", "biens très proches")}
    </span>
  );
}
