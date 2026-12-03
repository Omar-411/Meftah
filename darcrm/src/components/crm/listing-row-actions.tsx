"use client";

import { useState, useTransition } from "react";
import { announce } from "@/lib/toast";
import { quickDeleteListingAction, setListingStateAction } from "@/app/actions/crm";
import type { ListingStatus, Visibility } from "@/domain/listing/catalog";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";

interface Props {
  id: string;
  /** Used for the edit link (/crm/biens/<ref>/modifier). */
  listingRef: string;
  title: string;
  visibility: Visibility;
  status: ListingStatus;
}

/** One-click state changes, edit and delete. Publishing here is the same action as in the edit form: the public site updates instantly. */
export function ListingRowActions({ id, listingRef, title, visibility, status }: Props) {
  const [pending, startTransition] = useTransition();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const change = (next: { visibility?: Visibility; status?: ListingStatus }) => startTransition(async () => announce(await setListingStateAction(id, next)));
  const remove = () =>
    startTransition(async () => {
      const state = await quickDeleteListingAction(id);
      announce(state);
      if (state.status !== "error") setConfirmingDelete(false);
    });

  return (
    <div className="flex items-center gap-1">
      {visibility === "draft" ? (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => change({ visibility: "published" })}>
          <Icon name="publish" className="text-[18px]" />
          Publier
        </Button>
      ) : (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => change({ visibility: "draft" })}>
          <Icon name="visibility_off" className="text-[18px]" />
          Dépublier
        </Button>
      )}
      {status === "available" && (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => change({ status: "reserved" })} aria-label="Marquer comme réservé" title="Marquer comme réservé">
          <Icon name="bookmark" className="text-[18px]" />
        </Button>
      )}
      {status === "reserved" && (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => change({ status: "available" })} aria-label="Remettre disponible" title="Remettre disponible">
          <Icon name="undo" className="text-[18px]" />
        </Button>
      )}

      <span aria-hidden className="mx-1 h-6 w-px bg-outline-variant/60" />

      <ButtonLink href={`/crm/biens/${listingRef}/modifier`} size="sm" variant="ghost" aria-label={`Modifier « ${title} »`} title="Modifier" className="px-2.5">
        <Icon name="edit" className="text-[18px]" />
      </ButtonLink>
      <Button size="sm" variant="danger-ghost" disabled={pending} onClick={() => setConfirmingDelete(true)} aria-label={`Supprimer « ${title} »`} title="Supprimer" className="px-2.5">
        <Icon name="delete" className="text-[18px]" />
      </Button>

      <Modal
        open={confirmingDelete}
        onClose={() => !pending && setConfirmingDelete(false)}
        title="Supprimer ce bien ?"
        subtitle={title}
        icon="delete"
        tone="danger"
      >
        <p className="font-body-md text-body-md text-on-surface-variant">
          L&apos;annonce sera retirée du site et du CRM. Cette action est irréversible.
        </p>
        <div className="mt-space-lg flex justify-end gap-space-sm">
          <Button variant="ghost" disabled={pending} onClick={() => setConfirmingDelete(false)}>
            Annuler
          </Button>
          <Button variant="danger" disabled={pending} onClick={remove}>
            <Icon name={pending ? "progress_activity" : "delete"} className={pending ? "animate-spin text-[18px]" : "text-[18px]"} />
            {pending ? "Suppression…" : "Oui, supprimer"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
