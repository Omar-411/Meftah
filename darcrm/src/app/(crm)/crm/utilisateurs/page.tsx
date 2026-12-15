import type { Metadata } from "next";
import Link from "next/link";
import { listAccounts, teamWorkload } from "@/application/crm/users";
import type { ManagedAccount } from "@/domain/account/managed-account";
import type { Role } from "@/domain/auth/session";
import { pluralize } from "@/domain/shared/format";
import { getDeps } from "@/infrastructure/container";
import { AddMemberButton } from "@/components/crm/add-member-button";
import { PageHeader } from "@/components/crm/page-header";
import { TeamMemberCard } from "@/components/crm/team-member-card";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { loadOrRedirect, requireAdminPage } from "../_lib/guard";
import { FilterForm } from "@/components/ui/filter-form";

export const metadata: Metadata = { title: "Équipe" };

type Filter = Role | "all" | "inactive";

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: "all", label: "Tous" },
  { value: "admin", label: "Administrateurs" },
  { value: "agent", label: "Agents" },
  { value: "inactive", label: "Désactivés" },
];

const parseFilter = (value: string | undefined): Filter => (value === "admin" || value === "agent" || value === "inactive" ? value : "all");
const inFilter = (account: ManagedAccount, filter: Filter) =>
  filter === "all" ? true : filter === "inactive" ? !account.active : account.role === filter;
const matches = (account: ManagedAccount, query: string) =>
  [account.fullName, account.email, account.phone, account.jobTitle].some((field) => field.toLowerCase().includes(query));
const NO_WORK = { listings: 0, leads: 0 } as const;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ role?: string; q?: string }> }) {
  const { role: rawRole, q: rawQuery } = await searchParams;
  const session = await requireAdminPage();
  const deps = getDeps();
  const [accounts, workload] = await loadOrRedirect(() => Promise.all([listAccounts(deps, session), teamWorkload(deps, session)]));
  const filter = parseFilter(rawRole);
  const query = (rawQuery ?? "").trim().toLowerCase();
  const visible = accounts.filter((account) => inFilter(account, filter) && (query === "" || matches(account, query)));
  const countOf = (value: Filter) => accounts.filter((account) => inFilter(account, value)).length;
  const hrefFor = (value: Filter) => {
    const params = new URLSearchParams();
    if (value !== "all") params.set("role", value);
    if (rawQuery) params.set("q", rawQuery);
    const search = params.toString();
    return `/crm/utilisateurs${search ? `?${search}` : ""}`;
  };
  const colleaguesOf = (id: string) => accounts.filter((account) => account.id !== id && account.active).map(({ id: colleagueId, fullName }) => ({ id: colleagueId, fullName }));
  const active = accounts.filter((account) => account.active).length;

  return (
    <>
      <PageHeader title="Équipe" subtitle="Gérez les accès au CRM : agents et administrateurs." actions={<AddMemberButton />} />

      <dl className="mb-space-lg grid grid-cols-2 gap-space-sm lg:grid-cols-4">
        <Tile icon="groups" label="Membres" value={accounts.length} />
        <Tile icon="check_circle" label="Actifs" value={active} />
        <Tile icon="admin_panel_settings" label="Administrateurs" value={countOf("admin")} />
        <Tile icon="badge" label="Agents" value={countOf("agent")} />
      </dl>

      <div className="mb-space-md flex flex-wrap items-center justify-between gap-space-md">
        <nav aria-label="Filtrer l'équipe" className="flex max-w-full gap-1 overflow-x-auto whitespace-nowrap rounded-xl border border-outline-variant/60 bg-surface-container-low/70 p-1">
          {FILTERS.map(({ value, label }) => (
            <Link
              key={value}
              href={hrefFor(value)}
              aria-current={filter === value ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-1.5 font-label-md text-label-md transition-colors",
                filter === value ? "bg-surface-container-lowest text-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface",
              )}
            >
              {label} <span className="ml-0.5 opacity-60">{countOf(value)}</span>
            </Link>
          ))}
        </nav>
        <FilterForm className="w-full sm:w-72" role="search">
          {filter !== "all" && <input type="hidden" name="role" value={filter} />}
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-outline" />
          <input
            name="q"
            type="search"
            defaultValue={rawQuery ?? ""}
            placeholder="Nom, e-mail, téléphone…"
            aria-label="Rechercher un membre"
            className="h-10 w-full rounded-lg border border-outline-variant bg-surface-container-lowest pl-10 pr-3 font-body-md text-body-md focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/20"
          />
        </FilterForm>
      </div>

      {visible.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 px-space-lg py-space-xl text-center">
          <Icon name="person_search" className="text-[40px] text-outline" />
          <p className="font-body-md text-body-md text-on-surface-variant">Aucun membre ne correspond à cette recherche.</p>
          {(query || filter !== "all") && (
            <Link href="/crm/utilisateurs" className="font-label-md text-label-md text-action hover:underline">
              Effacer les filtres
            </Link>
          )}
        </div>
      ) : (
        <>
          <p className="mb-space-sm font-label-md text-label-md text-on-surface-variant">{pluralize(visible.length, "membre")}</p>
          <ul className="grid grid-cols-1 gap-space-md md:grid-cols-2 xl:grid-cols-3">
            {visible.map((account) => (
              <TeamMemberCard
                key={account.id}
                account={account}
                workload={workload[account.id] ?? NO_WORK}
                isSelf={account.id === session.userId}
                colleagues={colleaguesOf(account.id)}
              />
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Tile({ icon, label, value }: { icon: string; label: string; value: number }) {
  return (
    <div className="card flex items-center gap-space-sm p-space-md">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-fixed/40 text-primary">
        <Icon name={icon} className="text-[22px]" />
      </span>
      <div>
        <dt className="font-label-sm text-label-sm text-on-surface-variant">{label}</dt>
        <dd className="font-display text-[22px] font-semibold leading-tight text-on-surface">{value}</dd>
      </div>
    </div>
  );
}
