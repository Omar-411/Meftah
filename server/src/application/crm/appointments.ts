import {
  APPOINTMENT_KIND_LABELS,
  overlaps,
  type Appointment,
  type AppointmentKind,
  type AppointmentStatus,
} from "../../domain/appointment/appointment";
import { scopeOf, type Session } from "../../domain/auth/session";
import { newId } from "../../domain/shared/id";
import { addDays, toDateKey } from "../../domain/shared/format";
import { fail, ok, type Result } from "../../domain/shared/result";
import { NotFoundError } from "../errors";
import { assertCanAccess, requireStaff } from "../guards";
import type { DateRange, Deps } from "../ports";
import { toListingBrief, type ListingBrief } from "./types";

export interface AgendaItem {
  readonly appointment: Appointment;
  readonly leadName: string;
  readonly leadPhone: string;
  readonly listing: ListingBrief | null;
  readonly agentName: string;
}

type Option = { readonly id: string; readonly label: string };

export interface Agenda {
  readonly items: readonly AgendaItem[];
  /** Clients that can be given a new appointment. */
  readonly leadOptions: readonly Option[];
  /** Properties that can be visited. */
  readonly listingOptions: readonly Option[];
}

export interface WeekAgenda extends Agenda {
  readonly weekStart: Date;
}

type AgendaDeps = Pick<Deps, "appointments" | "leads" | "listings" | "agents">;

/** Every appointment of the staff member's scope starting within `range`, oldest first. */
export async function getAgenda(deps: AgendaDeps, session: Session | null, range: DateRange): Promise<Agenda> {
  const scope = scopeOf(requireStaff(session));
  const [appointments, leads, listings, agents] = await Promise.all([
    deps.appointments.list(scope, range),
    deps.leads.list(scope, {}),
    deps.listings.list({ kind: "all" }, {}),
    deps.agents.list(),
  ]);
  const leadById = new Map(leads.map((lead) => [lead.id, lead]));
  const listingById = new Map(listings.map((listing) => [listing.id, toListingBrief(listing)]));
  const agentName = new Map(agents.map((agent) => [agent.id, agent.fullName]));

  const items = appointments
    .map<AgendaItem>((appointment) => ({
      appointment,
      leadName: leadById.get(appointment.leadId)?.fullName ?? "Client supprimé",
      leadPhone: leadById.get(appointment.leadId)?.phone ?? "",
      listing: listingById.get(appointment.listingId) ?? null,
      agentName: agentName.get(appointment.agentId) ?? "—",
    }))
    .sort((a, b) => a.appointment.startsAt.localeCompare(b.appointment.startsAt));

  return {
    items,
    leadOptions: leads.filter((lead) => lead.stage !== "lost").map((lead) => ({ id: lead.id, label: lead.fullName })),
    listingOptions: listings
      .filter((listing) => listing.status !== "closed")
      .map((listing) => ({ id: listing.id, label: `${listing.ref} · ${listing.title}` })),
  };
}

export async function getWeekAgenda(deps: AgendaDeps, session: Session | null, weekStart: Date): Promise<WeekAgenda> {
  return { weekStart, ...(await getAgenda(deps, session, { from: weekStart, to: addDays(weekStart, 7) })) };
}

export interface AppointmentDetail extends AgendaItem {
  readonly listingOptions: readonly Option[];
}

export async function getAppointmentDetail(deps: AgendaDeps, session: Session | null, id: string): Promise<AppointmentDetail> {
  const staff = requireStaff(session);
  const appointment = await deps.appointments.findById(id);
  if (!appointment) throw new NotFoundError("Rendez-vous introuvable.");
  assertCanAccess(scopeOf(staff), appointment.agentId);

  const [lead, listings, agent] = await Promise.all([
    deps.leads.findById(appointment.leadId),
    deps.listings.list({ kind: "all" }, {}),
    deps.agents.findById(appointment.agentId),
  ]);
  const current = listings.find((listing) => listing.id === appointment.listingId);
  return {
    appointment,
    leadName: lead?.fullName ?? "Client supprimé",
    leadPhone: lead?.phone ?? "",
    listing: current ? toListingBrief(current) : null,
    agentName: agent?.fullName ?? "—",
    listingOptions: listings
      .filter((listing) => listing.status !== "closed" || listing.id === appointment.listingId)
      .map((listing) => ({ id: listing.id, label: `${listing.ref} · ${listing.title}` })),
  };
}

export interface ScheduleInput {
  readonly leadId: string;
  readonly kind: AppointmentKind;
  /** "" when not about a property; required for a visit. */
  readonly listingId: string;
  readonly startsAt: string;
  readonly durationMin: number;
  readonly notes: string;
  readonly report: string;
  readonly reminderMinutesBefore: number;
}

/** Up to a minute ago still counts as "now", so submitting the form at the current time plans it. */
const PAST_TOLERANCE_MS = 60_000;

/**
 * Plans an appointment with a client, or logs one that already happened:
 * a past date is saved as "done" (no clash check, no reminder) so the agent can record visits after the fact.
 */
export async function scheduleAppointment(
  deps: Pick<Deps, "appointments" | "leads" | "listings" | "notifications" | "agency">,
  session: Session | null,
  input: ScheduleInput,
  now: Date,
): Promise<Result<Appointment>> {
  const staff = requireStaff(session);
  const scope = scopeOf(staff);

  const lead = await deps.leads.findById(input.leadId);
  if (!lead) throw new NotFoundError("Client introuvable.");
  assertCanAccess(scope, lead.agentId);

  const listing = input.listingId ? await deps.listings.findById(input.listingId) : null;
  if (input.listingId && !listing) return fail("Ce bien n'existe plus.", { listingId: "Bien introuvable." });
  if (input.kind === "visit" && !listing) return fail("Choisissez le bien visité.", { listingId: "Bien requis pour une visite." });

  const start = new Date(input.startsAt);
  if (Number.isNaN(start.getTime())) return fail("Date ou heure invalide.", { startsAt: "Date requise." });
  const past = start.getTime() < now.getTime() - PAST_TOLERANCE_MS;

  if (!past) {
    const candidate = { startsAt: input.startsAt, durationMin: input.durationMin };
    const agenda = await deps.appointments.list({ kind: "agent", agentId: lead.agentId }, { from: addDays(start, -1), to: addDays(start, 1) });
    const clash = agenda.find((existing) => existing.status === "scheduled" && overlaps(existing, candidate));
    if (clash) return fail("Cet agent a déjà un rendez-vous sur ce créneau.", { startsAt: "Créneau occupé." });
  }

  const agency = await deps.agency.get();
  const appointment: Appointment = {
    id: newId("apt"),
    agencyId: agency.id,
    agentId: lead.agentId,
    leadId: lead.id,
    kind: input.kind,
    listingId: listing?.id ?? "",
    startsAt: input.startsAt,
    durationMin: input.durationMin,
    status: past ? "done" : "scheduled",
    notes: input.notes.trim(),
    report: input.report.trim(),
    reminderMinutesBefore: past ? 0 : input.reminderMinutesBefore,
  };
  const saved = await deps.appointments.create(appointment);

  if (!past && input.kind === "visit" && (lead.stage === "new" || lead.stage === "contacted")) {
    await deps.leads.save({ ...lead, stage: "visit_scheduled", updatedAt: now.toISOString() });
  }
  if (appointment.reminderMinutesBefore > 0) {
    await deps.notifications.add({
      id: newId("ntf"),
      userId: lead.agentId,
      kind: "reminder",
      title: `${APPOINTMENT_KIND_LABELS[input.kind]} avec ${lead.fullName}`,
      body: listing ? `${listing.ref} · ${listing.title}` : input.notes.trim() || APPOINTMENT_KIND_LABELS[input.kind],
      href: `/crm/rendez-vous/${saved.id}`,
      at: new Date(start.getTime() - appointment.reminderMinutesBefore * 60_000).toISOString(),
      read: false,
    });
  }
  return ok(saved);
}

export interface AppointmentDetailsInput {
  readonly kind: AppointmentKind;
  readonly listingId: string;
  readonly notes: string;
  readonly report: string;
}

/** Edits what the appointment is about, its goal and its report; date and status have their own flows. */
export async function updateAppointmentDetails(
  deps: Pick<Deps, "appointments" | "listings">,
  session: Session | null,
  id: string,
  input: AppointmentDetailsInput,
): Promise<Result<Appointment>> {
  const staff = requireStaff(session);
  const appointment = await deps.appointments.findById(id);
  if (!appointment) throw new NotFoundError("Rendez-vous introuvable.");
  assertCanAccess(scopeOf(staff), appointment.agentId);

  const listing = input.listingId ? await deps.listings.findById(input.listingId) : null;
  if (input.listingId && !listing) return fail("Ce bien n'existe plus.", { listingId: "Bien introuvable." });
  if (input.kind === "visit" && !listing) return fail("Choisissez le bien visité.", { listingId: "Bien requis pour une visite." });

  const updated: Appointment = {
    ...appointment,
    kind: input.kind,
    listingId: listing?.id ?? "",
    notes: input.notes.trim(),
    report: input.report.trim(),
  };
  await deps.appointments.save(updated);
  return ok(updated);
}

/**
 * Marking an appointment as done plans tomorrow's follow-up call, so the client does not fall silent afterwards.
 * The task is created here (not in the API) so the mock and the real backend behave the same.
 */
export async function setAppointmentStatus(
  deps: Pick<Deps, "appointments" | "leads" | "tasks">,
  session: Session | null,
  id: string,
  status: AppointmentStatus,
  now: Date,
): Promise<void> {
  const staff = requireStaff(session);
  const appointment = await deps.appointments.findById(id);
  if (!appointment) throw new NotFoundError("Rendez-vous introuvable.");
  assertCanAccess(scopeOf(staff), appointment.agentId);
  await deps.appointments.save({ ...appointment, status });

  if (status !== "done" || appointment.status === "done") return;
  const lead = await deps.leads.findById(appointment.leadId);
  if (!lead) return;
  await deps.tasks.create({
    id: newId("task"),
    agentId: lead.agentId,
    leadId: lead.id,
    title: `Relancer ${lead.fullName} après le rendez-vous`,
    dueDate: toDateKey(addDays(now, 1)),
    doneAt: null,
    createdAt: now.toISOString(),
  });
}

/** Removes an appointment for good (a mistake, a duplicate). To keep a trace, cancel it instead. */
export async function deleteAppointment(deps: Pick<Deps, "appointments">, session: Session | null, id: string): Promise<void> {
  const staff = requireStaff(session);
  const appointment = await deps.appointments.findById(id);
  if (!appointment) throw new NotFoundError("Rendez-vous introuvable.");
  assertCanAccess(scopeOf(staff), appointment.agentId);
  await deps.appointments.remove(id);
}
