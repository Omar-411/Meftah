export type AppointmentStatus = "scheduled" | "done" | "cancelled";

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  scheduled: "Planifié",
  done: "Effectué",
  cancelled: "Annulé",
};

/** What the meeting with the client is. Only a property visit needs a listing. */
export type AppointmentKind = "visit" | "meeting" | "call" | "valuation" | "other";

export const APPOINTMENT_KINDS: readonly AppointmentKind[] = ["visit", "meeting", "call", "valuation", "other"];

export const APPOINTMENT_KIND_LABELS: Record<AppointmentKind, string> = {
  visit: "Visite de bien",
  meeting: "Rendez-vous à l'agence",
  call: "Appel",
  valuation: "Estimation",
  other: "Autre",
};

export const APPOINTMENT_KIND_ICONS: Record<AppointmentKind, string> = {
  visit: "home_work",
  meeting: "handshake",
  call: "call",
  valuation: "request_quote",
  other: "event_note",
};

export interface Appointment {
  readonly id: string;
  readonly agencyId: string;
  readonly agentId: string;
  readonly leadId: string;
  readonly kind: AppointmentKind;
  /** "" when the appointment is not about a specific property. */
  readonly listingId: string;
  readonly startsAt: string;
  readonly durationMin: number;
  readonly status: AppointmentStatus;
  /** The goal of the appointment, written when it is planned. */
  readonly notes: string;
  /** What happened and the details, written afterwards. */
  readonly report: string;
  readonly reminderMinutesBefore: number;
}

/** Records saved before `kind` and `report` existed are read as plain property visits without a report. */
export function withAppointmentDefaults(appointment: Omit<Appointment, "kind" | "report"> & Partial<Pick<Appointment, "kind" | "report">>): Appointment {
  return { ...appointment, kind: appointment.kind ?? "visit", report: appointment.report ?? "", listingId: appointment.listingId ?? "" };
}

/** One line saying what the appointment is about: the property, or its type when no property is involved. */
export function appointmentSubject(kind: AppointmentKind, listing: { readonly ref: string; readonly title: string } | null): string {
  if (listing) return `${listing.ref} · ${listing.title}`;
  return kind === "visit" ? "Bien supprimé" : APPOINTMENT_KIND_LABELS[kind];
}

export const REMINDER_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 0, label: "Aucun rappel" },
  { value: 30, label: "30 minutes avant" },
  { value: 60, label: "1 heure avant" },
  { value: 1440, label: "La veille" },
];

export function endsAt(appointment: Pick<Appointment, "startsAt" | "durationMin">): Date {
  return new Date(new Date(appointment.startsAt).getTime() + appointment.durationMin * 60_000);
}

export function overlaps(a: Pick<Appointment, "startsAt" | "durationMin">, b: Pick<Appointment, "startsAt" | "durationMin">): boolean {
  return new Date(a.startsAt) < endsAt(b) && new Date(b.startsAt) < endsAt(a);
}
