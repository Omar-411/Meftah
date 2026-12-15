import type { Metadata } from "next";
import Link from "next/link";
import { listAuditLog } from "@/application/crm/audit";
import {
  AUDIT_ACTIONS,
  AUDIT_CATEGORY_ICONS,
  AUDIT_CATEGORY_LABELS,
  AUDIT_PAGE_SIZE,
  auditCategoryOf,
  type AuditCategory,
  type AuditEntry,
} from "@/domain/audit/audit";
import { ROLE_LABELS } from "@/domain/auth/session";
import { DEFAULT_TEMPLATES } from "@/domain/message/template";
import { pluralize } from "@/domain/shared/format";
import { getDeps } from "@/infrastructure/container";
import { PageHeader } from "@/components/crm/page-header";
import { AutoSubmitSelect } from "@/components/ui/auto-submit-select";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Pagination } from "@/components/ui/pagination";
import { cn } from "@/lib/cn";
import { loadOrRedirect, requireAdminPage } from "../_lib/guard";
import { FilterForm } from "@/components/ui/filter-form";

export const metadata: Metadata = { title: "Timestamps" };

// The agency works on Tunisian time, whatever timezone the server runs in.
const TIME_ZONE = "Africa/Tunis";
const DAY_KEY = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const DAY_LABEL = new Intl.DateTimeFormat("fr-FR", { timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long", year: "numeric" });
const CLOCK = new Intl.DateTimeFormat("fr-FR", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", second: "2-digit" });
const FULL = new Intl.DateTimeFormat("fr-FR", { timeZone: TIME_ZONE, dateStyle: "full", timeStyle: "medium" });

const isCategory = (value: string | undefined): value is AuditCategory => !!value && value in AUDIT_CATEGORY_LABELS;
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function dayLabel(at: Date, now: Date): string {
  const key = DAY_KEY.format(at);
  if (key === DAY_KEY.format(now)) return "Aujourd'hui";
  if (key === DAY_KEY.format(new Date(now.getTime() - 86_400_000))) return "Hier";
  return capitalize(DAY_LABEL.format(at));
}

function ago(at: Date, now: Date): string {
  const minutes = Math.round((now.getTime() - at.getTime()) / 60_000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  return `il y a ${pluralize(Math.floor(hours / 24), "jour")}`;
}

/** Consecutive entries of the same (Tunisian) day; the page is already newest first. */
function byDay(entries: readonly AuditEntry[], now: Date) {
  const groups: { label: string; items: AuditEntry[] }[] = [];
  for (const entry of entries) {
    const label = dayLabel(new Date(entry.at), now);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(entry);
    else groups.push({ label, items: [entry] });
  }
  return groups;
}

/** Where the record lives in the CRM, if it still exists. */
function targetHref(entry: AuditEntry): string | null {
  if (entry.action.endsWith(".delete")) return null;
  if ((entry.action.startsWith("listing.") || entry.action === "site.inquiry" || entry.action === "deal.create") && entry.targetRef) return `/crm/biens/${entry.targetRef}/modifier`;
  if (entry.action.startsWith("lead.") && entry.targetId) return `/crm/prospects/${entry.targetId}`;
  if (entry.action.startsWith("appointment.") && entry.targetId) return `/crm/rendez-vous/${entry.targetId}`;
  if (entry.action.startsWith("team.")) return "/crm/utilisateurs";
  if (entry.action.startsWith("template.")) return "/crm/parametres";
  return null;
}

function targetText(entry: AuditEntry): string | null {
  if (entry.action.startsWith("template.") && entry.targetId) return DEFAULT_TEMPLATES.find((template) => template.key === entry.targetId)?.label ?? entry.targetLabel;
  return entry.targetLabel;
}

function EntryRow({ entry, now }: { entry: AuditEntry; now: Date }) {
  const at = new Date(entry.at);
  const category = auditCategoryOf(entry.action);
  const isDelete = entry.action.endsWith(".delete");
  const href = targetHref(entry);
  const target = targetText(entry);
  const role = entry.actorRole === "visitor" ? "Visiteur" : ROLE_LABELS[entry.actorRole];

  return (
    <li className="group relative flex items-start gap-space-md py-3 pl-space-md pr-space-md transition-colors hover:bg-action-soft/40">
      <time dateTime={entry.at} title={capitalize(FULL.format(at))} className="w-[70px] shrink-0 pt-1.5 font-mono text-[13px] tabular-nums text-on-surface-variant">
        {CLOCK.format(at)}
      </time>

      <span
        className={cn(
          "relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-4 ring-surface-container-lowest",
          isDelete ? "bg-error-container text-error" : category === "site" ? "bg-[#e3f5ea] text-[#1e7a46]" : "bg-action-soft text-action",
        )}
      >
        <Icon name={isDelete ? "delete" : AUDIT_CATEGORY_ICONS[category]} className="text-[17px]" />
      </span>

      <div className="min-w-0 flex-1 pt-1">
        <p className="font-body-md text-body-md text-on-surface">
          <span className="font-semibold">{entry.actorName}</span> {AUDIT_ACTIONS[entry.action].verb}
          {target && (
            <>
              {" "}
              {href ? (
                <Link href={href} className="font-medium text-action hover:underline">
                  {target}
                </Link>
              ) : (
                <span className={cn("font-medium", isDelete ? "text-error line-through decoration-error/40" : "text-on-surface")}>{target}</span>
              )}
            </>
          )}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-label-sm text-label-sm text-on-surface-variant">
          <span className="rounded-full bg-surface-container-low px-2 py-0.5 font-medium text-slate-600">{role}</span>
          <span>{AUDIT_CATEGORY_LABELS[category]}</span>
          <span aria-hidden>·</span>
          <span>{ago(at, now)}</span>
        </p>
      </div>
    </li>
  );
}

export default async function TimestampsPage({ searchParams }: { searchParams: Promise<{ categorie?: string; personne?: string; page?: string }> }) {
  const session = await requireAdminPage();
  const params = await searchParams;
  const category = isCategory(params.categorie) ? params.categorie : undefined;
  const actorId = params.personne || undefined;
  const page = Math.max(1, Number(params.page) || 1);
  const now = new Date();

  const log = await loadOrRedirect(() => listAuditLog(getDeps(), session, { category, actorId, page, pageSize: AUDIT_PAGE_SIZE }));
  const filtered = Boolean(category || actorId);

  const hrefFor = (target: number) => {
    const query = new URLSearchParams();
    if (category) query.set("categorie", category);
    if (actorId) query.set("personne", actorId);
    if (target > 1) query.set("page", String(target));
    const text = query.toString();
    return text ? `/crm/timestamps?${text}` : "/crm/timestamps";
  };

  return (
    <>
      <PageHeader title="Timestamps" subtitle="Chaque action faite dans l'application : qui, quoi, sur quel élément, et à quelle heure (heure de Tunis)." />

      <FilterForm className="card mb-space-md flex flex-wrap items-center gap-space-sm p-space-sm">
        <Icon name="filter_list" className="ml-1 text-[20px] text-on-surface-variant" />
        <div className="w-full sm:w-56">
          <AutoSubmitSelect name="categorie" defaultValue={category ?? ""} aria-label="Type d'action">
            <option value="">Toutes les actions</option>
            {(Object.keys(AUDIT_CATEGORY_LABELS) as AuditCategory[]).map((value) => (
              <option key={value} value={value}>
                {AUDIT_CATEGORY_LABELS[value]}
              </option>
            ))}
          </AutoSubmitSelect>
        </div>
        <div className="w-full sm:w-56">
          <AutoSubmitSelect name="personne" defaultValue={actorId ?? ""} aria-label="Personne">
            <option value="">Toute l&apos;équipe</option>
            {log.actors.map((actor) => (
              <option key={actor.id} value={actor.id}>
                {actor.name}
              </option>
            ))}
          </AutoSubmitSelect>
        </div>
        <noscript>
          <button type="submit" className="font-label-md text-label-md text-action">Filtrer</button>
        </noscript>
        {filtered && (
          <ButtonLink href="/crm/timestamps" variant="ghost" size="sm">
            Effacer
          </ButtonLink>
        )}
        <span className="ml-auto pr-2 font-label-md text-label-md text-on-surface-variant">{pluralize(log.total, "action")}</span>
      </FilterForm>

      {log.entries.length === 0 ? (
        <EmptyState
          icon="history"
          title={filtered ? "Aucune action ne correspond" : "Aucune action enregistrée"}
          description={filtered ? "Modifiez ou effacez les filtres." : "Les actions de l'équipe apparaîtront ici dès qu'elles seront faites."}
        />
      ) : (
        <div className="space-y-space-lg">
          {byDay(log.entries, now).map((group) => (
            <section key={group.label} aria-label={group.label}>
              <h2 className="mb-space-sm flex items-center gap-2 font-label-md text-label-md font-semibold uppercase tracking-wider text-on-surface-variant">
                <Icon name="calendar_today" className="text-[16px] text-action" />
                {group.label}
                <span className="font-normal normal-case tracking-normal text-outline">· {pluralize(group.items.length, "action")}</span>
              </h2>
              <ol className="card relative overflow-hidden py-1 before:absolute before:bottom-4 before:left-[calc(0.75rem+70px+0.75rem+15px)] before:top-4 before:w-px before:bg-outline-variant/60">
                {group.items.map((entry) => (
                  <EntryRow key={entry.id} entry={entry} now={now} />
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}

      <Pagination page={log.page} total={log.total} pageSize={log.pageSize} hrefFor={hrefFor} />
    </>
  );
}
