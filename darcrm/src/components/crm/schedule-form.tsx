"use client";

import { useActionState, useState } from "react";
import { scheduleAppointmentAction } from "@/app/actions/crm";
import { APPOINTMENT_KIND_LABELS, APPOINTMENT_KINDS, REMINDER_OPTIONS, type AppointmentKind } from "@/domain/appointment/appointment";
import { IDLE } from "@/lib/form-state";
import { Field, FormMessage, SelectInput, TextInput, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";

interface Option {
  id: string;
  label: string;
}

interface Props {
  leadOptions: readonly Option[];
  listingOptions: readonly Option[];
  defaultLeadId: string;
  /** Pre-selected property (from the call sheet: the listing the client called about or the first one ticked). */
  defaultListingId?: string;
  defaultDate: string;
  /** Today, to tell a planned appointment from one being logged afterwards. */
  todayKey: string;
}

export function ScheduleForm({ leadOptions, listingOptions, defaultLeadId, defaultListingId = "", defaultDate, todayKey }: Props) {
  const [state, action] = useActionState(scheduleAppointmentAction, IDLE);
  const [kind, setKind] = useState<AppointmentKind>("visit");
  const [date, setDate] = useState(defaultDate);
  const errors = state.fields ?? {};
  // A past day is a log of what already happened: no reminder, and the report can be written straight away.
  const past = date < todayKey;

  return (
    <form action={action} className="grid gap-space-md sm:grid-cols-2">
      <Field label="Client" htmlFor="leadId">
        <SelectInput id="leadId" name="leadId" defaultValue={defaultLeadId} required>
          <option value="" disabled>Choisir…</option>
          {leadOptions.map((option) => (
            <option key={option.id} value={option.id}>{option.label}</option>
          ))}
        </SelectInput>
      </Field>
      <Field label="Type" htmlFor="kind">
        <SelectInput id="kind" name="kind" value={kind} onChange={(event) => setKind(event.target.value as AppointmentKind)}>
          {APPOINTMENT_KINDS.map((value) => (
            <option key={value} value={value}>{APPOINTMENT_KIND_LABELS[value]}</option>
          ))}
        </SelectInput>
      </Field>
      <Field label={kind === "visit" ? "Bien visité" : "Bien concerné (facultatif)"} htmlFor="listingId" error={errors.listingId} className="sm:col-span-2">
        <SelectInput id="listingId" name="listingId" defaultValue={listingOptions.some((option) => option.id === defaultListingId) ? defaultListingId : ""} required={kind === "visit"}>
          <option value="" disabled={kind === "visit"}>{kind === "visit" ? "Choisir…" : "Aucun bien en particulier"}</option>
          {listingOptions.map((option) => (
            <option key={option.id} value={option.id}>{option.label}</option>
          ))}
        </SelectInput>
      </Field>
      <Field label="Date" htmlFor="date" error={errors.startsAt}>
        <TextInput id="date" name="date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required error={errors.startsAt} />
      </Field>
      <Field label="Heure" htmlFor="time">
        <TextInput id="time" name="time" type="time" defaultValue="10:00" required />
      </Field>
      <Field label="Durée" htmlFor="durationMin">
        <SelectInput id="durationMin" name="durationMin" defaultValue="45">
          {[15, 30, 45, 60, 90, 120].map((minutes) => (
            <option key={minutes} value={minutes}>{minutes} min</option>
          ))}
        </SelectInput>
      </Field>
      {past ? (
        <p className="self-end pb-2 font-body-sm text-body-sm text-on-surface-variant">Date passée : le rendez-vous sera enregistré comme effectué.</p>
      ) : (
        <Field label="Rappel" htmlFor="reminder">
          <SelectInput id="reminder" name="reminder" defaultValue="60">
            {REMINDER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectInput>
        </Field>
      )}
      <Field label="Objectif" htmlFor="notes" hint="Pourquoi ce rendez-vous ? Ce qu'il faut préparer." className="sm:col-span-2">
        <Textarea id="notes" name="notes" rows={2} maxLength={5000} placeholder="Ex. : 2e visite avec son épouse, apporter le plan et le titre foncier." />
      </Field>
      {past && (
        <Field label="Compte rendu" htmlFor="report" hint="Ce qui s'est passé, les remarques du client, la suite." className="sm:col-span-2">
          <Textarea id="report" name="report" rows={5} maxLength={5000} placeholder="Ex. : a aimé la terrasse, trouve le prix élevé, propose 380 000 TND. Rappeler vendredi." />
        </Field>
      )}
      <div className="space-y-space-sm sm:col-span-2">
        <FormMessage state={state} />
        <SubmitButton icon="event_available">{past ? "Enregistrer le rendez-vous" : "Planifier le rendez-vous"}</SubmitButton>
      </div>
    </form>
  );
}
