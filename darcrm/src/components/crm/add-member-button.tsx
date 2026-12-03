"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { CreateStaffForm } from "./create-staff-form";

export function AddMemberButton() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Icon name="person_add" className="text-[18px]" />
        Ajouter un membre
      </Button>
      <Modal open={open} onClose={close} icon="person_add" title="Ajouter un membre" subtitle="La personne se connecte avec cet e-mail et le mot de passe provisoire." className="max-w-2xl">
        <CreateStaffForm onCreated={close} />
      </Modal>
    </>
  );
}
