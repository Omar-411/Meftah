import type { Metadata } from "next";
import Link from "next/link";
import { getAgenda } from "@/application/crm/appointments";
import {
  addDays,
  addMonths,
  capitalize,
  parseDateKey,
  parseMonthKey,
  startOfDay,
  startOfMonth,
  startOfWeek,
  toDateKey,
  toMonthKey,
} from "@/domain/shared/format";
import { getDeps } from "@/infrastructure/container";
import { MonthGrid, WeekColumns } from "@/components/crm/agenda-views";
import { PageHeader } from "@/components/crm/page-header";
import { ScheduleForm } from "@/components/crm/schedule-form";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/cn";
import { loadOrRedirect, requireStaffPage } from "../_lib/guard";

export const metadata: Metadata = { title: "Rendez-vous" };

type SearchParams = Promise<{ vue?: string; mois?: string; semaine?: string; prospect?: string; bien?: string }>;

const MONTH_LABEL = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });
const DAY_MONTH = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" });

export default async function AgendaPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireStaffPage("/crm/rendez-vous");
  const { vue, mois, semaine, prospect, bien } = await searchParams;
  const now = new Date();
  const today = startOfDay(now);
  const view = vue === "semaine" ? "week" : "month";

  // Month view: 6 full weeks starting on the Monday before the 1st. Week view: Monday to Sunday.
  const monthStart = startOfMonth(parseMonthKey(mois) ?? now);
  const weekStart = startOfWeek(parseDateKey(semaine) ?? now);
  const from = view === "month" ? startOfWeek(monthStart) : weekStart;
  const to = addDays(from, view === "month" ? 42 : 7);
  const agenda = await loadOrRedirect(() => getAgenda(getDeps(), session, { from, to }));

  const shift = (offset: number) =>
    view === "month"
      ? `/crm/rendez-vous?mois=${toMonthKey(addMonths(monthStart, offset))}`
      : `/crm/rendez-vous?vue=semaine&semaine=${toDateKey(addDays(weekStart, offset * 7))}`;
  const title = view === "month" ? capitalize(MONTH_LABEL.format(monthStart)) : `Semaine du ${DAY_MONTH.format(weekStart)} au ${DAY_MONTH.format(addDays(weekStart, 6))}`;
  const toggle = (target: "month" | "week", label: string, href: string) => (
    <Link
      href={href}
      aria-current={view === target ? "page" : undefined}
      className={cn(
        "rounded-lg px-space-md py-1.5 font-label-md text-label-md transition-colors",
        view === target ? "bg-surface-container-lowest font-semibold text-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface",
      )}
    >
      {label}
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Rendez-vous"
        subtitle="Visites et rencontres avec vos clients, avec l'objectif et le compte rendu de chacune."
        actions={
          <ButtonLink href="#nouveau">
            <Icon name="add" className="text-[20px]" />
            Nouveau rendez-vous
          </ButtonLink>
        }
      />

      <div className="mb-space-md flex flex-wrap items-center justify-between gap-space-sm">
        <div className="flex items-center gap-space-sm">
          <div className="inline-flex items-center gap-1 rounded-xl bg-surface-container-low p-1">
            <Link href={shift(-1)} aria-label={view === "month" ? "Mois précédent" : "Semaine précédente"} className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-surface-container-lowest">
              <Icon name="chevron_left" className="text-[20px]" />
            </Link>
            <Link href={view === "month" ? "/crm/rendez-vous" : "/crm/rendez-vous?vue=semaine"} className="rounded-lg px-space-sm py-1 font-label-md text-label-md text-on-surface hover:bg-surface-container-lowest">
              Aujourd&apos;hui
            </Link>
            <Link href={shift(1)} aria-label={view === "month" ? "Mois suivant" : "Semaine suivante"} className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-surface-container-lowest">
              <Icon name="chevron_right" className="text-[20px]" />
            </Link>
          </div>
          <h2 className="font-headline-md text-headline-md text-on-surface">{title}</h2>
        </div>
        <nav aria-label="Affichage" className="inline-flex items-center gap-1 rounded-xl bg-surface-container-low p-1">
          {toggle("month", "Mois", `/crm/rendez-vous?mois=${toMonthKey(view === "month" ? monthStart : weekStart)}`)}
          {toggle("week", "Semaine", `/crm/rendez-vous?vue=semaine&semaine=${toDateKey(view === "week" ? weekStart : monthStart)}`)}
        </nav>
      </div>

      {view === "month" ? (
        <MonthGrid gridStart={from} month={monthStart.getMonth()} today={today} items={agenda.items} />
      ) : (
        <WeekColumns weekStart={weekStart} today={today} items={agenda.items} showAgent={session.role === "admin"} />
      )}

      <div id="nouveau" className="mt-space-lg max-w-3xl scroll-mt-24">
        <Panel icon="event_available" title="Nouveau rendez-vous">
          <p className="-mt-space-sm mb-space-md font-body-sm text-body-sm text-on-surface-variant">
            Planifiez un rendez-vous à venir, ou choisissez une date passée pour noter une visite déjà faite.
          </p>
          <ScheduleForm
            leadOptions={agenda.leadOptions}
            listingOptions={agenda.listingOptions}
            defaultLeadId={prospect ?? ""}
            defaultListingId={bien ?? ""}
            defaultDate={toDateKey(now)}
            todayKey={toDateKey(now)}
          />
        </Panel>
      </div>
    </>
  );
}
