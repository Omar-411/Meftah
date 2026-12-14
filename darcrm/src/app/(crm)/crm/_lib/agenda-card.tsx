import Link from "next/link";
import { getAgenda, type AgendaItem } from "@/application/crm/appointments";
import { appointmentSubject } from "@/domain/appointment/appointment";
import type { Session } from "@/domain/auth/session";
import { addDays, formatMonthShortFr, formatTimeFr, formatWeekdayShortFr, isSameDay, startOfDay } from "@/domain/shared/format";
import { getDeps } from "@/infrastructure/container";
import { Icon } from "@/components/ui/icon";
import { loadOrRedirect } from "./guard";

/**
 * Compact "today" card for the top-right corner of the dashboard and Aujourd'hui headers.
 * When nothing is planned today it lists the next scheduled appointments (within 30 days) instead.
 * `today` can be passed when the page already loaded today's appointments.
 */
export async function AgendaCard({ session, now, today }: { session: Session; now: Date; today?: readonly AgendaItem[] }) {
  const deps = getDeps();
  const dayStart = startOfDay(now);
  const items = today ?? (await loadOrRedirect(() => getAgenda(deps, session, { from: dayStart, to: addDays(dayStart, 1) }))).items;
  const upcoming =
    items.length > 0
      ? []
      : (await loadOrRedirect(() => getAgenda(deps, session, { from: addDays(dayStart, 1), to: addDays(dayStart, 31) }))).items
          .filter((item) => item.appointment.status === "scheduled")
          .slice(0, UPCOMING_LIMIT);
  return <TodayAgenda items={items} upcoming={upcoming} now={now} />;
}


const UPCOMING_LIMIT = 3;

/** "Demain" or "Lun 7 Déc" for an upcoming appointment. */
function dayLabel(date: Date, now: Date): string {
  return isSameDay(date, addDays(now, 1)) ? "Demain" : `${formatWeekdayShortFr(date)} ${date.getDate()} ${formatMonthShortFr(date)}`;
}

function TodayAgenda({ items, upcoming, now }: { items: readonly AgendaItem[]; upcoming: readonly AgendaItem[]; now: Date }) {
  const showUpcoming = items.length === 0 && upcoming.length > 0;
  const list = showUpcoming ? upcoming : items;
  return (
    <section aria-label="Agenda du jour" className="card relative w-full overflow-hidden p-space-md sm:w-80">
      <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-orange-500 to-orange-300" />
      <div className="mb-space-sm flex items-center justify-between gap-space-sm">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-100">
            <Icon name="today" className="text-[18px] text-orange-700" />
          </span>
          <h2 className="font-label-md text-label-md font-semibold text-on-surface">{showUpcoming ? "Prochains rendez-vous" : "Agenda du jour"}</h2>
          {items.length > 0 && <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[11px] font-semibold text-white">{items.length}</span>}
        </div>
        <Link href="/crm/rendez-vous" className="font-label-sm text-label-sm text-action hover:underline">Semaine</Link>
      </div>
      {showUpcoming && <p className="-mt-1 mb-1.5 font-label-sm text-label-sm text-on-surface-variant">Rien de prévu aujourd&apos;hui.</p>}
      {list.length === 0 ? (
        <p className="font-body-sm text-body-sm text-on-surface-variant">Aucun rendez-vous prévu pour le moment.</p>
      ) : (
        <ul className="max-h-40 space-y-1 overflow-y-auto">
          {list.map((item) => (
            <li key={item.appointment.id}>
              <Link href={`/crm/rendez-vous/${item.appointment.id}`} className="flex items-center gap-space-sm rounded-lg px-1.5 py-1 hover:bg-surface-container-low">
                <span className={showUpcoming ? "w-16 shrink-0 font-label-md text-label-md font-semibold text-primary" : "w-12 shrink-0 font-label-md text-label-md font-semibold text-primary"}>
                  {showUpcoming && <span className="block text-[10px] font-medium leading-tight text-on-surface-variant">{dayLabel(new Date(item.appointment.startsAt), now)}</span>}
                  {formatTimeFr(new Date(item.appointment.startsAt))}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-label-md text-label-md font-semibold text-on-surface">{item.leadName}</span>
                  <span className="block truncate font-body-sm text-body-sm text-on-surface-variant">{appointmentSubject(item.appointment.kind, item.listing)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

