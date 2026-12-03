"use client";

import { useActionState, useEffect } from "react";
import { createStaffAccountAction } from "@/app/actions/users";
import { IDLE } from "@/lib/form-state";
import { cn } from "@/lib/cn";
import { Field, FormMessage } from "@/components/ui/form";
import { IconInput, PasswordInput, useFormFields } from "@/components/ui/field-kit";
import { Icon } from "@/components/ui/icon";
import { SubmitButton } from "@/components/ui/submit-button";

const INITIAL = { fullName: "", email: "", phone: "", jobTitle: "", password: "", role: "agent" };

/** What each role can do, said plainly where the choice is made. */
const ROLE_CHOICES = [
  {
    value: "agent",
    icon: "badge",
    title: "Agent",
    text: "Gère ses propres biens, prospects, demandes et rendez-vous.",
  },
  {
    value: "admin",
    icon: "admin_panel_settings",
    title: "Administrateur",
    text: "Même accès que vous : toute l'agence, l'équipe, les paramètres.",
  },
] as const;

/** `onCreated` lets a dialog close itself once the account exists (the toast confirms it). */
export function CreateStaffForm({ onCreated }: { onCreated?: () => void } = {}) {
  const [state, action] = useActionState(createStaffAccountAction, IDLE);
  const { values, errors, bind, set } = useFormFields(state, INITIAL, { resetOnSuccess: true });
  useEffect(() => {
    if (state.status === "success") onCreated?.();
  }, [state, onCreated]);

  return (
    <form action={action} noValidate className="grid gap-space-md sm:grid-cols-2">
      <fieldset className="sm:col-span-2">
        <legend className="mb-1 font-label-md text-label-md text-on-surface">Rôle</legend>
        <div className="grid gap-space-sm sm:grid-cols-2">
          {ROLE_CHOICES.map((choice) => {
            const selected = values.role === choice.value;
            return (
              <label
                key={choice.value}
                className={cn(
                  "flex cursor-pointer items-start gap-space-sm rounded-xl border p-space-md transition-colors",
                  selected ? "border-primary-container bg-primary-fixed/30 ring-1 ring-primary-container" : "border-outline-variant/50 hover:bg-surface-container-low",
                )}
              >
                <input
                  type="radio"
                  name="role"
                  value={choice.value}
                  checked={selected}
                  onChange={() => set("role", choice.value)}
                  className="mt-1 h-4 w-4 accent-primary-container"
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 font-label-md text-label-md font-semibold text-on-surface">
                    <Icon name={choice.icon} className="text-[18px] text-primary" />
                    {choice.title}
                  </span>
                  <span className="block font-body-sm text-body-sm text-on-surface-variant">{choice.text}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <Field label="Nom complet" htmlFor="fullName" error={errors.fullName}>
        <IconInput id="fullName" icon="person" autoComplete="off" error={errors.fullName} {...bind("fullName")} />
      </Field>
      <Field label="E-mail de connexion" htmlFor="email" error={errors.email}>
        <IconInput id="email" icon="mail" type="email" autoComplete="off" error={errors.email} {...bind("email")} />
      </Field>
      <Field label="Téléphone" htmlFor="phone" error={errors.phone}>
        <IconInput id="phone" icon="call" type="tel" inputMode="tel" placeholder="98 123 456" error={errors.phone} {...bind("phone")} />
      </Field>
      <Field label="Fonction" htmlFor="jobTitle" hint="Facultatif. Affiché sur les annonces." error={errors.jobTitle}>
        <IconInput id="jobTitle" icon="badge" placeholder={values.role === "admin" ? "Directeur d'agence" : "Conseiller immobilier"} error={errors.jobTitle} {...bind("jobTitle")} />
      </Field>
      <Field
        label="Mot de passe provisoire"
        htmlFor="password"
        hint="8 caractères minimum. À transmettre à la personne, qui pourra le changer dans son profil."
        error={errors.password}
        className="sm:col-span-2"
      >
        <PasswordInput id="password" autoComplete="new-password" error={errors.password} {...bind("password")} />
      </Field>
      <div className="space-y-space-sm sm:col-span-2">
        <FormMessage state={state} />
        <SubmitButton icon="person_add">{values.role === "admin" ? "Créer le compte administrateur" : "Créer le compte agent"}</SubmitButton>
      </div>
    </form>
  );
}
