"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAgencySettings, markNotificationRead, markNotificationsRead, saveAgencySettings } from "@/application/crm/admin";
import { deleteAppointment, scheduleAppointment, setAppointmentStatus, updateAppointmentDetails } from "@/application/crm/appointments";
import { createLead, findDuplicateLeads, logActivity, moveLeadStage, reassignLead, updateLeadSearch, type DuplicateLead } from "@/application/crm/leads";
import { createTask } from "@/application/crm/tasks";
import { describeCriteria, normalizeLeadSearch } from "@/domain/lead/criteria";
import { addDays, toDateKey } from "@/domain/shared/format";
import { deleteListing, listListingsToWatermark, replaceListingPhotos, saveListing, setListingState } from "@/application/crm/listings";
import type { AgencySettings } from "@/domain/agency/agency";
import { APPOINTMENT_KINDS, type AppointmentKind, type AppointmentStatus } from "@/domain/appointment/appointment";
import type { ListingStatus, Visibility } from "@/domain/listing/catalog";
import { needsWatermark, type Listing, type ListingPhoto } from "@/domain/listing/listing";
import type { ActivityKind, LeadSource, LeadStage } from "@/domain/lead/lead";
import { STAGE_LABELS } from "@/domain/lead/lead";
import { ok } from "@/domain/shared/result";
import { getDeps } from "@/infrastructure/container";
import { setFlash } from "@/infrastructure/flash";
import { readSession } from "@/infrastructure/session";
import { optionalNumber, stateFromResult, text, type FormState } from "@/lib/form-state";
import { run } from "./run";

/** CRM data feeds the public site too (CRM is the source of truth), so any change refreshes everything. */
const refreshEverything = () => revalidatePath("/", "layout");

export async function saveListingAction(_previous: FormState, data: FormData): Promise<FormState> {
  let draft: Listing;
  try {
    draft = JSON.parse(text(data, "payload")) as Listing;
  } catch {
    return { status: "error", message: "Le formulaire est invalide, rechargez la page." };
  }
  const result = await run(async () => saveListing(getDeps(), await readSession(), draft, new Date()));
  if (!result.ok) return stateFromResult(result, "");
  refreshEverything();
  if (!draft.id) {
    await setFlash("success", result.value.visibility === "published" ? "Annonce créée et visible sur le site." : "Brouillon créé.");
    redirect(`/crm/biens/${result.value.ref}/modifier?cree=1`);
  }
  return stateFromResult(result, result.value.visibility === "published" ? "Annonce enregistrée et visible sur le site." : "Brouillon enregistré.");
}

export async function setListingStateAction(id: string, change: { visibility?: Visibility; status?: ListingStatus }): Promise<FormState> {
  const result = await run(async () => setListingState(getDeps(), await readSession(), id, change, new Date()));
  if (result.ok) refreshEverything();
  const message = change.visibility === "published" ? "Annonce publiée : elle est visible sur le site." : change.visibility === "draft" ? "Annonce repassée en brouillon." : "Statut de l'annonce mis à jour.";
  return stateFromResult(result, message);
}

export async function deleteListingAction(id: string): Promise<void> {
  const result = await run(async () => {
    await deleteListing(getDeps(), await readSession(), id);
    return ok(true);
  });
  if (result.ok) refreshEverything();
  await setFlash(result.ok ? "success" : "error", result.ok ? "Annonce supprimée." : result.error);
  redirect("/crm/biens");
}

/** Delete from the listings table: stays on the page (filters and page number kept) and reports through a toast. */
export async function quickDeleteListingAction(id: string): Promise<FormState> {
  const result = await run(async () => {
    await deleteListing(getDeps(), await readSession(), id);
    return ok(true);
  });
  if (result.ok) refreshEverything();
  return stateFromResult(result, "Annonce supprimée.");
}

const MANUAL_SOURCES: readonly LeadSource[] = ["phone", "whatsapp", "referral", "portal", "manual"];
const FOLLOW_UP_DAYS: Record<string, number> = { tomorrow: 1, in_3_days: 3, next_week: 7 };

/** What the call sheet sends (as JSON in "payload"): contact, search, and what to do next. */
interface CallSheetPayload {
  readonly fullName?: unknown;
  readonly phone?: unknown;
  readonly email?: unknown;
  readonly source?: unknown;
  readonly message?: unknown;
  readonly listingId?: unknown;
  readonly search?: unknown;
  readonly followUp?: unknown;
  readonly sentListingRefs?: unknown;
}

const str = (value: unknown) => (typeof value === "string" ? value : "");

/**
 * Creates the prospect from the call sheet, then what the agent chose there: the call itself in the journal,
 * the WhatsApp selection if one was sent, a callback task, or straight to planning a visit.
 */
export async function createLeadAction(_previous: FormState, data: FormData): Promise<FormState> {
  let payload: CallSheetPayload;
  try {
    payload = JSON.parse(text(data, "payload")) as CallSheetPayload;
  } catch {
    return { status: "error", message: "Le formulaire est invalide, rechargez la page." };
  }
  const search = normalizeLeadSearch(payload.search);
  const source = MANUAL_SOURCES.find((value) => value === payload.source) ?? "phone";
  const followUp = str(payload.followUp);
  const sentRefs = Array.isArray(payload.sentListingRefs) ? payload.sentListingRefs.filter((ref): ref is string => typeof ref === "string").slice(0, 20) : [];
  const now = new Date();

  const result = await run(async () => {
    const deps = getDeps();
    const session = await readSession();
    const created = await createLead(
      deps,
      session,
      {
        fullName: str(payload.fullName),
        phone: str(payload.phone),
        email: str(payload.email),
        source,
        message: str(payload.message),
        listingId: str(payload.listingId) || null,
        criteria: search.criteria,
        timeline: search.timeline,
        financing: search.financing,
        matchAlerts: search.matchAlerts,
      },
      now,
    );
    if (!created.ok) return created;
    const lead = created.value;
    if (source === "phone") await logActivity(deps, session, lead.id, "call", `Premier appel. Recherche : ${describeCriteria(search.criteria)}.`, now);
    if (sentRefs.length > 0) await logActivity(deps, session, lead.id, "whatsapp", `Sélection envoyée sur WhatsApp : ${sentRefs.join(", ")}.`, now);
    const days = FOLLOW_UP_DAYS[followUp];
    if (days) await createTask(deps, session, { leadId: lead.id, title: `Rappeler ${lead.fullName}`, dueDate: toDateKey(addDays(now, days)) }, now);
    return created;
  });
  if (!result.ok) return stateFromResult(result, "");
  refreshEverything();
  const lead = result.value;
  if (followUp === "visit") {
    await setFlash("success", "Prospect créé. Planifiez la visite.");
    const listingId = str(payload.listingId);
    redirect(`/crm/rendez-vous?prospect=${lead.id}${listingId ? `&bien=${encodeURIComponent(listingId)}` : ""}#nouveau`);
  }
  await setFlash("success", FOLLOW_UP_DAYS[followUp] ? "Prospect créé, rappel ajouté à vos tâches." : "Prospect créé.");
  redirect(`/crm/prospects/${lead.id}`);
}

/** Checked while the agent types the phone number on the call sheet. */
export async function findDuplicateLeadsAction(phone: string): Promise<DuplicateLead[]> {
  const result = await run(async () => ok(await findDuplicateLeads(getDeps(), await readSession(), phone)));
  return result.ok ? result.value : [];
}

/** The agent sent a selection of listings on WhatsApp from the prospect page: keep a trace in the journal. */
export async function logSelectionSentAction(leadId: string, refs: readonly string[]): Promise<FormState> {
  const clean = refs.filter((ref) => typeof ref === "string").slice(0, 20);
  if (clean.length === 0) return { status: "idle" };
  const result = await run(async () => logActivity(getDeps(), await readSession(), leadId, "whatsapp", `Sélection envoyée sur WhatsApp : ${clean.join(", ")}.`, new Date()));
  if (result.ok) refreshEverything();
  return stateFromResult(result, "Envoi noté dans le journal.");
}

export async function moveLeadStageAction(leadId: string, stage: LeadStage, _previous: FormState, data: FormData): Promise<FormState> {
  const result = await run(async () =>
    moveLeadStage(
      getDeps(),
      await readSession(),
      leadId,
      stage,
      {
        lostReason: text(data, "lostReason"),
        deal:
          stage === "closed"
            ? { listingId: text(data, "listingId"), amount: optionalNumber(data, "amount") ?? 0, commissionRate: optionalNumber(data, "commissionRate") ?? 0 }
            : undefined,
      },
      new Date(),
    ),
  );
  if (result.ok) refreshEverything();
  return stateFromResult(result, "Étape mise à jour.");
}

/** Used by the kanban's quick stage selector, which only offers stages that need no extra details. */
export async function quickMoveLeadAction(leadId: string, data: FormData): Promise<FormState> {
  const stage = text(data, "stage") as LeadStage;
  const result = await run(async () => moveLeadStage(getDeps(), await readSession(), leadId, stage, {}, new Date()));
  if (result.ok) refreshEverything();
  return stateFromResult(result, `Prospect déplacé : ${STAGE_LABELS[stage] ?? "étape mise à jour"}.`);
}

export async function logActivityAction(leadId: string, _previous: FormState, data: FormData): Promise<FormState> {
  const result = await run(async () => logActivity(getDeps(), await readSession(), leadId, text(data, "kind") as ActivityKind, text(data, "summary"), new Date()));
  if (result.ok) refreshEverything();
  return stateFromResult(result, "Échange enregistré.");
}

export async function reassignLeadAction(leadId: string, data: FormData): Promise<FormState> {
  const result = await run(async () => reassignLead(getDeps(), await readSession(), leadId, text(data, "agentId"), new Date()));
  if (result.ok) refreshEverything();
  return stateFromResult(result, "Prospect réassigné. L'agent a été prévenu.");
}

export async function updateLeadSearchAction(leadId: string, _previous: FormState, data: FormData): Promise<FormState> {
  let raw: unknown;
  try {
    raw = JSON.parse(text(data, "payload"));
  } catch {
    return { status: "error", message: "Le formulaire est invalide, rechargez la page." };
  }
  const result = await run(async () => updateLeadSearch(getDeps(), await readSession(), leadId, normalizeLeadSearch(raw), new Date()));
  if (result.ok) refreshEverything();
  return stateFromResult(result, "Recherche enregistrée.");
}

const appointmentKind = (data: FormData): AppointmentKind => {
  const raw = text(data, "kind");
  return APPOINTMENT_KINDS.find((kind) => kind === raw) ?? "visit";
};

export async function scheduleAppointmentAction(_previous: FormState, data: FormData): Promise<FormState> {
  const startsAt = new Date(`${text(data, "date")}T${text(data, "time")}:00`);
  const result = await run(async () =>
    scheduleAppointment(
      getDeps(),
      await readSession(),
      {
        leadId: text(data, "leadId"),
        kind: appointmentKind(data),
        listingId: text(data, "listingId"),
        startsAt: Number.isNaN(startsAt.getTime()) ? "" : startsAt.toISOString(),
        durationMin: optionalNumber(data, "durationMin") ?? 45,
        notes: text(data, "notes"),
        report: text(data, "report"),
        reminderMinutesBefore: optionalNumber(data, "reminder") ?? 0,
      },
      new Date(),
    ),
  );
  if (!result.ok) return stateFromResult(result, "");
  refreshEverything();
  await setFlash("success", result.value.status === "done" ? "Rendez-vous enregistré." : "Rendez-vous planifié.");
  redirect(`/crm/rendez-vous/${result.value.id}`);
}

export async function updateAppointmentDetailsAction(id: string, _previous: FormState, data: FormData): Promise<FormState> {
  const result = await run(async () =>
    updateAppointmentDetails(getDeps(), await readSession(), id, {
      kind: appointmentKind(data),
      listingId: text(data, "listingId"),
      notes: text(data, "notes"),
      report: text(data, "report"),
    }),
  );
  if (result.ok) refreshEverything();
  return stateFromResult(result, "Compte rendu enregistré.");
}

export async function setAppointmentStatusAction(id: string, status: AppointmentStatus): Promise<FormState> {
  const result = await run(async () => {
    await setAppointmentStatus(getDeps(), await readSession(), id, status, new Date());
    return ok(true);
  });
  if (result.ok) refreshEverything();
  return stateFromResult(result, status === "done" ? "Rendez-vous effectué. Une relance est prévue demain dans vos tâches." : status === "cancelled" ? "Rendez-vous annulé." : "Rendez-vous replanifié.");
}

/** Deletes the appointment and goes back to the calendar (`backTo`), which the deleted page can no longer show. */
export async function deleteAppointmentAction(id: string, backTo: string): Promise<FormState> {
  const result = await run(async () => {
    await deleteAppointment(getDeps(), await readSession(), id);
    return ok(true);
  });
  if (!result.ok) return stateFromResult(result, "");
  refreshEverything();
  await setFlash("success", "Rendez-vous supprimé.");
  redirect(backTo.startsWith("/crm/") ? backTo : "/crm/rendez-vous");
}

export async function saveSettingsAction(_previous: FormState, data: FormData): Promise<FormState> {
  const current = await run(async () => ok(await getAgencySettings(getDeps(), await readSession())));
  if (!current.ok) return stateFromResult(current, "");

  const next: AgencySettings = {
    ...current.value,
    name: text(data, "name"),
    tagline: text(data, "tagline"),
    phone: text(data, "phone"),
    whatsapp: text(data, "whatsapp"),
    email: text(data, "email"),
    address: text(data, "address"),
    whatsappAlertsEnabled: data.get("whatsappAlertsEnabled") === "on",
    visitRemindersEnabled: data.get("visitRemindersEnabled") === "on",
  };
  const result = await run(async () => saveAgencySettings(getDeps(), await readSession(), next));
  if (result.ok) refreshEverything();
  return stateFromResult(result, "Paramètres enregistrés.");
}

export async function markNotificationsReadAction(): Promise<void> {
  await run(async () => {
    await markNotificationsRead(getDeps(), await readSession());
    return ok(true);
  });
  revalidatePath("/crm", "layout");
}

/** Opening a notification marks it read, then goes where it points (only CRM pages, never another site). */
export async function openNotificationAction(id: string, href: string): Promise<void> {
  await run(async () => {
    await markNotificationRead(getDeps(), await readSession(), id);
    return ok(true);
  });
  revalidatePath("/crm", "layout");
  redirect(href.startsWith("/crm") ? href : "/crm/notifications");
}

/** Inbox actions on a request from the site: handled = the client was contacted; archived = no follow-up (spam, duplicate…). */
export async function setRequestStateAction(leadId: string, state: "handled" | "archived" | "todo"): Promise<FormState> {
  const stage: LeadStage = state === "handled" ? "contacted" : state === "archived" ? "lost" : "new";
  const result = await run(async () =>
    moveLeadStage(getDeps(), await readSession(), leadId, stage, { lostReason: "Demande du site archivée" }, new Date()),
  );
  if (result.ok) refreshEverything();
  const done = { handled: "Demande marquée comme traitée.", archived: "Demande archivée.", todo: "Demande remise à traiter." } as const;
  return stateFromResult(result, done[state]);
}

/** What the bulk logo tool needs per listing: only the photos still missing the logo. */
export interface WatermarkTarget {
  readonly id: string;
  readonly ref: string;
  readonly title: string;
  readonly photos: readonly ListingPhoto[];
}

export async function listWatermarkTargetsAction(): Promise<{ ok: true; targets: WatermarkTarget[] } | { ok: false; message: string }> {
  const result = await run(async () => ok(await listListingsToWatermark(getDeps(), await readSession())));
  if (!result.ok) return { ok: false, message: result.error };
  return {
    ok: true,
    targets: result.value.map((listing) => ({ id: listing.id, ref: listing.ref, title: listing.title, photos: listing.photos.filter(needsWatermark) })),
  };
}

/** Saves one batch of logo-stamped photos (old photo id → new photo) on a listing. */
export async function replaceListingPhotosAction(id: string, replacements: Record<string, ListingPhoto>): Promise<{ ok: true } | { ok: false; message: string }> {
  const result = await run(async () => replaceListingPhotos(getDeps(), await readSession(), id, replacements, new Date()));
  if (!result.ok) {
    const fields = result.fields ? Object.values(result.fields).join(" ") : "";
    return { ok: false, message: [result.error, fields].filter(Boolean).join(" ") };
  }
  return { ok: true };
}

export async function refreshAfterWatermarkAction(): Promise<void> {
  refreshEverything();
}
