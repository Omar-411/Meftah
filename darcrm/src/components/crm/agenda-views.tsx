import Link from "next/link";
import type { AgendaItem } from "@/application/crm/appointments";
import { setAppointmentStatusAction } from "@/app/actions/crm";
import { APPOINTMENT_KIND_ICONS, APPOINTMENT_KIND_LABELS, appointmentSubject } from "@/domain/appointment/appointment";
import { addDays, formatTimeFr, formatWeekdayShortFr, isSameDay, telLink, toDateKey } from "@/domain/shared/format";
import { cn } from "@/lib/cn";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { AppointmentStatusBadge } from "./badges";

const detailHref = (item: AgendaItem) => `/crm/rendez-vous/${item.appointment.id}`;
const onDay = (items: readonly AgendaItem[], day: Date) => items.filter((item) => isSameDay(new Date(item.appointment.startsAt), day));

/** A done appointment without a report is flagged, so nothing that happened goes unrecorded. */
const missingReport = (item: AgendaItem) => item.appointment.status === "done" && !item.appointment.report;

const CHIP_TONES = {
  scheduled: "border-l-primary-container bg-primary-fixed/50 text-on-primary-fixed hover:bg-primary-fixed",
  done: "border-l-secondary bg-secondary-fixed/40 text-on-secondary-fixed hover:bg-secondary-fixed/70",
  cancelled: "border-l-outline bg-surface-container-high text-on-surface-variant line-through hover:bg-surface-container-highest",
} as const;

function AppointmentChip({ item }: { item: AgendaItem }) {
  const { appointment } = item;
  return (
    <Link
      href={detailHref(item)}
      title={`${APPOINTMENT_KIND_LABELS[appointment.kind]} · ${item.leadName} · ${appointmentSubject(appointment.kind, item.listing)}`}
      className={cn("flex items-center gap-1 rounded-md border-l-[3px] px-1.5 py-0.5 font-label-sm text-label-sm transition-colors", CHIP_TONES[appointment.status])}
    >
      <Icon name={APPOINTMENT_KIND_ICONS[appointment.kind]} className="text-[14px]" />
      <span className="font-semibold">{formatTimeFr(new Date(appointment.startsAt))}</span>
      <span className="truncate">{item.leadName}</span>
      {missingReport(item) && <Icon name="edit_note" className="ml-auto text-[16px] text-tertiary" />}
    </Link>
  );
}

const MAX_CHIPS = 3;

interface MonthGridProps {
  /** Monday of the first row; the grid always shows 6 weeks. */
  gridStart: Date;
  month: number;
  today: Date;
  items: readonly AgendaItem[];
}

export function MonthGrid({ gridStart, month, today, items }: MonthGridProps) {
  const days = Array.from({ length: 42 }, (_, index) => addDays(gridStart, index));
  const inMonth = days.filter((day) => day.getMonth() === month);

  return (
    <>
      {/* Desktop: the classic month grid. */}
      <div className="card hidden overflow-hidden md:block">
        <div className="grid grid-cols-7 border-b border-outline-variant/30 bg-surface-container-low">
          {days.slice(0, 7).map((day) => (
            <p key={day.getDay()} className="px-space-sm py-2 font-label-sm text-label-sm font-semibold uppercase tracking-wide text-on-surface-variant">
              {formatWeekdayShortFr(day)}
            </p>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day, index) => {
            const dayItems = onDay(items, day);
            const isToday = isSameDay(day, today);
            const outside = day.getMonth() !== month;
            return (
              <div
                key={toDateKey(day)}
                className={cn(
                  "min-h-[118px] border-outline-variant/30 p-1.5",
                  index % 7 !== 6 && "border-r",
                  index < 35 && "border-b",
                  outside && "bg-surface-container-low/50",
                )}
              >
                <Link
                  href={`/crm/rendez-vous?vue=semaine&semaine=${toDateKey(day)}`}
                  aria-label={`Voir la semaine du ${toDateKey(day)}`}
                  className={cn(
                    "mb-1 flex h-7 w-7 items-center justify-center rounded-full font-label-md text-label-md transition-colors hover:bg-surface-container-high",
                    isToday ? "bg-primary-container font-semibold text-on-primary hover:bg-primary" : outside ? "text-outline" : "text-on-surface",
                  )}
                >
                  {day.getDate()}
                </Link>
                <div className="space-y-1">
                  {dayItems.slice(0, MAX_CHIPS).map((item) => (
                    <AppointmentChip key={item.appointment.id} item={item} />
                  ))}
                  {dayItems.length > MAX_CHIPS && (
                    <Link href={`/crm/rendez-vous?vue=semaine&semaine=${toDateKey(day)}`} className="block px-1.5 font-label-sm text-label-sm font-semibold text-primary hover:underline">
                      +{dayItems.length - MAX_CHIPS} autres
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile: the month's days that have appointments, as a list. */}
      <div className="space-y-space-sm md:hidden">
        {inMonth.filter((day) => onDay(items, day).length > 0).map((day) => (
          <section key={toDateKey(day)} className="card p-space-sm">
            <h2 className={cn("mb-space-sm font-label-md text-label-md font-semibold", isSameDay(day, today) ? "text-primary" : "text-on-surface")}>
              {formatWeekdayShortFr(day)} {day.getDate()}
            </h2>
            <div className="space-y-1">
              {onDay(items, day).map((item) => (
                <AppointmentChip key={item.appointment.id} item={item} />
              ))}
            </div>
          </section>
        ))}
        {inMonth.every((day) => onDay(items, day).length === 0) && (
          <p className="card p-space-md text-center font-body-md text-body-md text-on-surface-variant">Aucun rendez-vous ce mois-ci.</p>
        )}
      </div>
    </>
  );
}

interface WeekColumnsProps {
  weekStart: Date;
  today: Date;
  items: readonly AgendaItem[];
  showAgent: boolean;
}

export function WeekColumns({ weekStart, today, items, showAgent }: WeekColumnsProps) {
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));

  return (
    <div className="grid gap-space-sm md:grid-cols-7">
      {days.map((day) => {
        const isToday = isSameDay(day, today);
        return (
          <section
            key={toDateKey(day)}
            aria-label={toDateKey(day)}
            className={cn("min-h-28 min-w-0 rounded-2xl p-space-sm", isToday ? "bg-primary-fixed/40 ring-2 ring-primary-container/40" : "bg-surface-container-low")}
          >
            <h2 className="mb-space-sm flex items-baseline justify-between px-1 font-label-md text-label-md font-semibold text-on-surface">
              {formatWeekdayShortFr(day)}
              <span className="font-label-sm text-label-sm text-on-surface-variant">{day.getDate()}</span>
            </h2>
            <ul className="space-y-space-sm">
              {onDay(items, day).map((item) => {
                const { appointment } = item;
                return (
                  <li key={appointment.id} className={cn("card p-space-sm", appointment.status === "cancelled" && "opacity-60")}>
                    <Link href={detailHref(item)} className="block rounded-lg hover:opacity-80">
                      <p className="flex items-center gap-1 font-label-md text-label-md font-semibold text-primary">
                        <Icon name={APPOINTMENT_KIND_ICONS[appointment.kind]} className="text-[16px]" />
                        {formatTimeFr(new Date(appointment.startsAt))}
                      </p>
                      <p className="font-label-md text-label-md font-semibold text-on-surface">{item.leadName}</p>
                      <p className="truncate font-label-sm text-label-sm text-on-surface-variant">{appointmentSubject(appointment.kind, item.listing)}</p>
                      {showAgent && <p className="font-label-sm text-label-sm text-outline">{item.agentName}</p>}
                      {missingReport(item) && (
                        <p className="mt-1 flex items-center gap-1 font-label-sm text-label-sm font-semibold text-tertiary">
                          <Icon name="edit_note" className="text-[16px]" />
                          Compte rendu à écrire
                        </p>
                      )}
                    </Link>
                    {appointment.status === "scheduled" ? (
                      <div className="mt-1.5 flex items-center gap-1">
                        {item.leadPhone && (
                          <a href={telLink(item.leadPhone)} aria-label={`Appeler ${item.leadName}`} className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-container-low text-primary">
                            <Icon name="call" className="text-[16px]" />
                          </a>
                        )}
                        <ActionForm action={setAppointmentStatusAction.bind(null, appointment.id, "done")}>
                          <Button type="submit" size="sm" variant="ghost" aria-label="Marquer comme effectué"><Icon name="check_circle" className="text-[18px]" /></Button>
                        </ActionForm>
                        <ActionForm action={setAppointmentStatusAction.bind(null, appointment.id, "cancelled")}>
                          <Button type="submit" size="sm" variant="ghost" aria-label="Annuler le rendez-vous"><Icon name="cancel" className="text-[18px]" /></Button>
                        </ActionForm>
                      </div>
                    ) : (
                      <AppointmentStatusBadge status={appointment.status} className="mt-1.5" />
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
