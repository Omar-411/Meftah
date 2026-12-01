"use client";

import { useActionState, useState } from "react";
import { updateAppointmentDetailsAction } from "@/app/actions/crm";
import { APPOINTMENT_KIND_LABELS, APPOINTMENT_KINDS, type Appointment, type AppointmentKind } from "@/domain/appointment/appointment";
import { IDLE } from "@/lib/form-state";
import { Field, FormMessage, SelectInput, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";

interface Props {
  appointment: Pick<Appointment, "id" | "kind" | "listingId" | "notes" | "report" | "status">;
  listingOptions: ReadonlyArray<{ id: string; label: string }>;
}

export function AppointmentReportForm({ appointment, listingOptions }: Props) {
  const [state, action] = useActionState(updateAppointmentDetailsAction.bind(null, appointment.id), IDLE);
  const [kind, setKind] = useState<AppointmentKind>(appointment.kind);
  const errors = state.fields ?? {};

  return (
    <form action={action} className="space-y-space-md">
      <div className="grid gap-space-md sm:grid-cols-2">
        <Field label="Type" htmlFor="kind">
          <SelectInput id="kind" name="kind" value={kind} onChange={(event) => setKind(event.target.value as AppointmentKind)}>
            {APPOINTMENT_KINDS.map((value) => (
              <option key={value} value={value}>{APPOINTMENT_KIND_LABELS[value]}</option>
            ))}
          </SelectInput>
        </Field>
        <Field label={kind === "visit" ? "Bien visité" : "Bien concerné (facultatif)"} htmlFor="listingId" error={errors.listingId}>
          <SelectInput id="listingId" name="listingId" defaultValue={appointment.listingId} required={kind === "visit"}>
            <option value="" disabled={kind === "visit"}>{kind === "visit" ? "Choisir…" : "Aucun bien en particulier"}</option>
            {listingOptions.map((option) => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
          </SelectInput>
        </Field>
      </div>

      <Field label="Objectif" htmlFor="notes" hint="Pourquoi ce rendez-vous ? Ce qu'il faut préparer.">
        <Textarea id="notes" name="notes" rows={3} maxLength={5000} defaultValue={appointment.notes} placeholder="Ex. : 2e visite avec son épouse, apporter le plan et le titre foncier." />
      </Field>

      <Field label="Compte rendu et détails" htmlFor="report" hint="Ce qui s'est passé, les remarques du client, ce qui a été convenu, la suite.">
        <Textarea
          id="report"
          name="report"
          rows={10}
          maxLength={5000}
          defaultValue={appointment.report}
          autoFocus={appointment.status === "done" && !appointment.report}
          placeholder={"Ex. :\n- A aimé la terrasse et la luminosité.\n- Trouve le prix élevé, propose 380 000 TND.\n- Veut revoir le bien avec son architecte.\n→ Rappeler vendredi avec la réponse du propriétaire."}
        />
      </Field>

      <FormMessage state={state} />
      <SubmitButton icon="save">Enregistrer</SubmitButton>
    </form>
  );
}
