"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { deleteStaffAccountAction, setActiveAction, updateStaffAccountAction } from "@/app/actions/users";
import type { ManagedAccount, StaffWorkload } from "@/domain/account/managed-account";
import { ROLE_LABELS } from "@/domain/auth/session";
import { pluralize } from "@/domain/shared/format";
import { IDLE } from "@/lib/form-state";
import { cn } from "@/lib/cn";
import { announce } from "@/lib/toast";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IconInput, PasswordInput, useFormFields } from "@/components/ui/field-kit";
import { Field, FormMessage, SelectInput } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { SubmitButton } from "@/components/ui/submit-button";

export interface Colleague {
  readonly id: string;
  readonly fullName: string;
}

interface TeamMemberCardProps {
  account: ManagedAccount;
  workload: StaffWorkload;
  isSelf: boolean;
  /** Active team members other than this one: who can receive their work on deletion. */
  colleagues: readonly Colleague[];
}

type Dialog = "edit" | "delete" | null;

export function TeamMemberCard({ account, workload, isSelf, colleagues }: TeamMemberCardProps) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [pending, startTransition] = useTransition();
  const close = () => setDialog(null);
  const toggleActive = () => startTransition(async () => announce(await setActiveAction(account.id, !account.active)));

  return (
    <li
      className={cn(
        "card group relative flex min-w-0 flex-col gap-space-md p-space-md transition-shadow hover:shadow-md",
        !account.active && "bg-surface-container-low/60",
      )}
    >
      <div className="flex items-start gap-space-sm">
        <div className="relative shrink-0">
          <Avatar name={account.fullName} size={48} className={cn(!account.active && "opacity-50 grayscale")} />
          <span
            className={cn("absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-surface-container-lowest", account.active ? "bg-emerald-500" : "bg-outline")}
            title={account.active ? "Actif" : "Désactivé"}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className={cn("truncate font-label-md text-[15px] font-semibold", account.active ? "text-on-surface" : "text-on-surface-variant")}>
            {account.fullName}
            {isSelf && <span className="ml-1.5 font-normal text-on-surface-variant">(vous)</span>}
          </p>
          <p className="truncate font-body-sm text-body-sm text-on-surface-variant">{account.jobTitle || ROLE_LABELS[account.role]}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            <Badge tone={account.role === "admin" ? "highlight" : "info"}>
              <Icon name={account.role === "admin" ? "admin_panel_settings" : "badge"} className="mr-1 text-[14px]" />
              {ROLE_LABELS[account.role]}
            </Badge>
            {!account.active && <Badge tone="danger">Désactivé</Badge>}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label={`Actions pour ${account.fullName}`}>
          <IconAction icon="edit" label="Modifier" onClick={() => setDialog("edit")} />
          <IconAction
            icon={account.active ? "person_off" : "person_check"}
            label={isSelf && account.active ? "Vous ne pouvez pas désactiver votre propre compte" : account.active ? "Désactiver" : "Réactiver"}
            onClick={toggleActive}
            disabled={pending || (isSelf && account.active)}
            busy={pending}
          />
          <IconAction
            icon="delete"
            label={isSelf ? "Vous ne pouvez pas supprimer votre propre compte" : "Supprimer"}
            tone="danger"
            onClick={() => setDialog("delete")}
            disabled={isSelf}
          />
        </div>
      </div>

      <div className="space-y-1 font-body-sm text-body-sm">
        <a href={`mailto:${account.email}`} className="flex min-w-0 items-center gap-2 text-on-surface-variant hover:text-primary">
          <Icon name="mail" className="text-[16px]" />
          <span className="truncate">{account.email}</span>
        </a>
        {account.phone ? (
          <a href={`tel:${account.phone.replace(/\s+/g, "")}`} className="flex items-center gap-2 text-on-surface-variant hover:text-primary">
            <Icon name="call" className="text-[16px]" />
            {account.phone}
          </a>
        ) : (
          <p className="flex items-center gap-2 text-outline">
            <Icon name="call" className="text-[16px]" />
            Pas de téléphone
          </p>
        )}
      </div>

      <div className="mt-auto flex gap-space-sm border-t border-outline-variant/30 pt-space-sm">
        <Stat icon="home_work" value={workload.listings} label={workload.listings > 1 ? "biens" : "bien"} />
        <Stat icon="person_search" value={workload.leads} label={workload.leads > 1 ? "prospects" : "prospect"} />
      </div>

      <Modal open={dialog === "edit"} onClose={close} icon="manage_accounts" title={`Modifier ${account.fullName}`} subtitle="Les changements s'appliquent dès l'enregistrement.">
        <EditMemberForm account={account} isSelf={isSelf} onDone={close} />
      </Modal>
      <Modal open={dialog === "delete"} onClose={close} icon="person_remove" tone="danger" title={`Supprimer ${account.fullName} ?`} subtitle="Son compte et son accès au CRM seront supprimés définitivement.">
        <DeleteMemberForm account={account} workload={workload} colleagues={colleagues} onDone={close} />
      </Modal>
    </li>
  );
}

function IconAction({ icon, label, onClick, disabled, busy, tone }: { icon: string; label: string; onClick: () => void; disabled?: boolean; busy?: boolean; tone?: "danger" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant transition-colors disabled:cursor-not-allowed disabled:opacity-35",
        tone === "danger" ? "hover:bg-error-container hover:text-error" : "hover:bg-surface-container-high hover:text-primary",
      )}
    >
      <Icon name={busy ? "progress_activity" : icon} className={cn("text-[19px]", busy && "animate-spin")} />
    </button>
  );
}

function Stat({ icon, value, label }: { icon: string; value: number; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-container-low px-2.5 py-1 font-label-sm text-label-sm text-on-surface-variant">
      <Icon name={icon} className="text-[16px] text-primary" />
      <strong className="font-semibold text-on-surface">{value}</strong> {label}
    </span>
  );
}

function EditMemberForm({ account, isSelf, onDone }: { account: ManagedAccount; isSelf: boolean; onDone: () => void }) {
  const [state, action] = useActionState(updateStaffAccountAction.bind(null, account.id), IDLE);
  const { values, errors, bind, set } = useFormFields(state, {
    fullName: account.fullName,
    email: account.email,
    phone: account.phone,
    jobTitle: account.jobTitle,
    role: account.role === "admin" ? "admin" : "agent",
    password: "",
  });
  useEffect(() => {
    if (state.status === "success") onDone();
  }, [state, onDone]);

  return (
    <form action={action} noValidate className="grid gap-space-md sm:grid-cols-2">
      <Field label="Nom complet" htmlFor={`fullName-${account.id}`} error={errors.fullName} className="sm:col-span-2">
        <IconInput id={`fullName-${account.id}`} icon="person" autoComplete="off" error={errors.fullName} {...bind("fullName")} />
      </Field>
      <Field label="E-mail de connexion" htmlFor={`email-${account.id}`} error={errors.email}>
        <IconInput id={`email-${account.id}`} icon="mail" type="email" autoComplete="off" error={errors.email} {...bind("email")} />
      </Field>
      <Field label="Téléphone" htmlFor={`phone-${account.id}`} error={errors.phone}>
        <IconInput id={`phone-${account.id}`} icon="call" type="tel" inputMode="tel" placeholder="98 123 456" error={errors.phone} {...bind("phone")} />
      </Field>
      <Field label="Fonction" htmlFor={`jobTitle-${account.id}`} hint="Affichée sur les annonces." error={errors.jobTitle}>
        <IconInput id={`jobTitle-${account.id}`} icon="badge" placeholder="Conseiller immobilier" error={errors.jobTitle} {...bind("jobTitle")} />
      </Field>
      <Field
        label="Rôle"
        htmlFor={`role-${account.id}`}
        hint={isSelf ? "Vous ne pouvez pas changer votre propre rôle." : undefined}
        error={errors.role}
      >
        <SelectInput id={`role-${account.id}`} name="role" value={values.role} disabled={isSelf} onChange={(event) => set("role", event.target.value)}>
          <option value="agent">Agent</option>
          <option value="admin">Administrateur</option>
        </SelectInput>
        {isSelf && <input type="hidden" name="role" value={values.role} />}
      </Field>
      <Field
        label="Nouveau mot de passe"
        htmlFor={`password-${account.id}`}
        hint="Laissez vide pour garder l'actuel. 8 caractères minimum, à transmettre à la personne."
        error={errors.password}
        className="sm:col-span-2"
      >
        <PasswordInput id={`password-${account.id}`} autoComplete="new-password" placeholder="Inchangé" error={errors.password} {...bind("password")} />
      </Field>
      <div className="space-y-space-sm sm:col-span-2">
        <FormMessage state={state} />
        <div className="flex justify-end gap-space-sm">
          <Button variant="ghost" onClick={onDone}>
            Annuler
          </Button>
          <SubmitButton icon="save">Enregistrer</SubmitButton>
        </div>
      </div>
    </form>
  );
}

function DeleteMemberForm({ account, workload, colleagues, onDone }: { account: ManagedAccount; workload: StaffWorkload; colleagues: readonly Colleague[]; onDone: () => void }) {
  const holds = workload.listings + workload.leads > 0;
  const [transferTo, setTransferTo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      setError(null);
      const state = await deleteStaffAccountAction(account.id, transferTo || null);
      announce(state);
      if (state.status === "success") onDone();
      else setError(state.message ?? "Suppression impossible.");
    });

  return (
    <div className="space-y-space-md font-body-md text-body-md">
      {holds ? (
        <>
          <p className="rounded-lg bg-surface-container-low px-space-md py-space-sm text-on-surface-variant">
            {account.fullName} gère <strong className="text-on-surface">{pluralize(workload.listings, "bien")}</strong> et{" "}
            <strong className="text-on-surface">{pluralize(workload.leads, "prospect")}</strong>. Ils seront transférés, avec ses rendez-vous et ses tâches, au membre choisi.
          </p>
          <Field label="Transférer à" htmlFor={`transfer-${account.id}`}>
            <SelectInput id={`transfer-${account.id}`} value={transferTo} onChange={(event) => setTransferTo(event.target.value)}>
              <option value="">Choisir un membre…</option>
              {colleagues.map((colleague) => (
                <option key={colleague.id} value={colleague.id}>
                  {colleague.fullName}
                </option>
              ))}
            </SelectInput>
          </Field>
        </>
      ) : (
        <p className="text-on-surface-variant">Ce membre ne gère aucun bien ni prospect.</p>
      )}
      <p className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface-variant">
        <Icon name="info" className="mt-0.5 text-[18px]" />
        Pour simplement bloquer l&apos;accès en gardant tout l&apos;historique, désactivez plutôt le compte.
      </p>
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-lg bg-error-container px-space-md py-2 font-body-sm text-body-sm text-on-error-container">
          <Icon name="error" className="mt-0.5 text-[18px]" />
          {error}
        </p>
      )}
      <div className="flex justify-end gap-space-sm">
        <Button variant="ghost" onClick={onDone} disabled={pending}>
          Annuler
        </Button>
        <Button variant="danger" onClick={confirm} disabled={pending || (holds && transferTo === "")}>
          <Icon name={pending ? "progress_activity" : "delete"} className={cn("text-[18px]", pending && "animate-spin")} />
          Supprimer définitivement
        </Button>
      </div>
    </div>
  );
}
