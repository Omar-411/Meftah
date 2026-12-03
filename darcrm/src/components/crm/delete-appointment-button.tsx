"use client";

import { useState, useTransition } from "react";
import { deleteAppointmentAction } from "@/app/actions/crm";
import { announce } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";

/** Small trash button on the appointment page; asks for confirmation before deleting for good. */
export function DeleteAppointmentButton({ id, label, backTo }: { id: string; label: string; backTo: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      // On success the action redirects to the calendar; only an error comes back here.
      const state = await deleteAppointmentAction(id, backTo);
      announce(state);
      setOpen(false);
    });

  return (
    <>
      <Button type="button" variant="danger-ghost" onClick={() => setOpen(true)} aria-label="Supprimer le rendez-vous" title="Supprimer le rendez-vous">
        <Icon name="delete" className="text-[20px]" />
        <span className="max-sm:hidden">Supprimer</span>
      </Button>
      <Modal open={open} onClose={() => !pending && setOpen(false)} title="Supprimer ce rendez-vous ?" subtitle={label} icon="delete" tone="danger">
        <p className="font-body-md text-body-md text-on-surface-variant">
          Le rendez-vous et son compte rendu seront supprimés définitivement. Pour garder une trace, utilisez plutôt « Annuler ».
        </p>
        <div className="mt-space-lg flex justify-end gap-space-sm">
          <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
            Garder
          </Button>
          <Button type="button" variant="danger" onClick={confirm} disabled={pending}>
            <Icon name={pending ? "progress_activity" : "delete"} className={pending ? "animate-spin text-[20px]" : "text-[20px]"} />
            {pending ? "Suppression…" : "Supprimer"}
          </Button>
        </div>
      </Modal>
    </>
  );
}
