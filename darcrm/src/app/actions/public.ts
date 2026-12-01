"use server";

import { revalidatePath } from "next/cache";
import { createInquiry } from "@/application/public/create-inquiry";
import { getDeps } from "@/infrastructure/container";
import { stateFromResult, text, type FormState } from "@/lib/form-state";
import { run } from "./run";

export async function submitInquiryAction(slug: string, _previous: FormState, data: FormData): Promise<FormState> {
  const result = await run(() =>
    createInquiry(
      getDeps(),
      slug,
      { fullName: text(data, "fullName"), phone: text(data, "phone"), email: text(data, "email"), message: text(data, "message") },
    ),
  );
  if (result.ok) revalidatePath("/crm", "layout");
  return stateFromResult(result, "Merci ! Votre demande est envoyée, l'agent vous rappelle rapidement.");
}
