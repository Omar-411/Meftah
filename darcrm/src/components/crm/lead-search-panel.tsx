"use client";

import { useActionState, useState, useTransition } from "react";
import { logSelectionSentAction, updateLeadSearchAction } from "@/app/actions/crm";
import type { MatchableListing } from "@/application/crm/types";
import type { LeadSearch } from "@/domain/lead/criteria";
import { leadTemperature } from "@/domain/lead/lead";
import { IDLE } from "@/lib/form-state";
import { announce } from "@/lib/toast";
import { FormMessage } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { SubmitButton } from "@/components/ui/submit-button";
import { TemperatureBadge } from "./badges";
import { BudgetPicker, MatchAlertsToggle, Qualification, QuickEntryBox, SizeAndMustHaves, TransactionAndTypes, ZonePicker } from "./lead-search-editor";
import { LiveMatches } from "./live-matches";

interface Props {
  readonly leadId: string;
  readonly clientName: string;
  readonly phone: string;
  readonly initial: LeadSearch;
  readonly listings: readonly MatchableListing[];
}

/** The prospect's search on their page: the same editor as the call sheet, matches updated live, saved in one click. */
export function LeadSearchPanel({ leadId, clientName, phone, initial, listings }: Props) {
  const [state, action] = useActionState(updateLeadSearchAction.bind(null, leadId), IDLE);
  const [search, setSearch] = useState(initial);
  const [selected, setSelected] = useState<string[]>([]);
  const [, startTransition] = useTransition();
  const dirty = JSON.stringify(search) !== JSON.stringify(initial);

  return (
    <section className="card min-w-0 p-space-lg">
      <div className="mb-space-md flex flex-wrap items-center justify-between gap-space-sm border-b border-outline-variant/30 pb-space-sm">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-container-low">
            <Icon name="manage_search" className="text-[20px] text-primary" />
          </span>
          <h2 className="font-headline-md text-headline-md text-on-surface">Recherche du client</h2>
        </div>
        <TemperatureBadge temperature={leadTemperature(search)} />
      </div>

      <div className="grid gap-space-lg xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <form action={action} className="min-w-0">
          <input type="hidden" name="payload" value={JSON.stringify(search)} />
          <QuickEntryBox search={search} onChange={setSearch} />
          <div className="mt-space-md">
            <TransactionAndTypes search={search} onChange={setSearch} />
            <ZonePicker search={search} onChange={setSearch} />
            <BudgetPicker search={search} onChange={setSearch} />
            <SizeAndMustHaves search={search} onChange={setSearch} />
            <Qualification search={search} onChange={setSearch} />
          </div>
          <div className="mt-space-md">
            <MatchAlertsToggle search={search} onChange={setSearch} />
          </div>
          <div className="sticky bottom-0 -mx-space-lg mt-space-md space-y-space-sm border-t border-outline-variant/30 bg-surface-container-lowest/95 px-space-lg py-space-sm backdrop-blur">
            <FormMessage state={state} />
            <div className="flex flex-wrap items-center justify-between gap-space-sm">
              <p className="font-label-sm text-label-sm text-on-surface-variant">{dirty ? "Modifications non enregistrées." : "Recherche à jour."}</p>
              <div className="flex gap-space-xs">
                {dirty && (
                  <button type="button" onClick={() => setSearch(initial)} className="rounded-xl px-space-md font-label-md text-label-md font-semibold text-action hover:bg-action-soft">
                    Annuler
                  </button>
                )}
                <SubmitButton icon="save" variant={dirty ? "primary" : "secondary"}>
                  Enregistrer la recherche
                </SubmitButton>
              </div>
            </div>
          </div>
        </form>

        <LiveMatches
          className="border-none p-0 shadow-none xl:sticky xl:top-20 xl:self-start"
          listings={listings}
          search={search}
          onWiden={(criteria) => setSearch({ ...search, criteria })}
          selected={selected}
          onSelectedChange={setSelected}
          clientName={clientName}
          phone={phone}
          onSent={(refs) =>
            startTransition(async () => {
              announce(await logSelectionSentAction(leadId, refs));
              setSelected([]);
            })
          }
        />
      </div>
    </section>
  );
}
