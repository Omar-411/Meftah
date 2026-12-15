import type { Metadata } from "next";
import Link from "next/link";
import { listAgentOptions } from "@/application/crm/admin";
import { listLeads } from "@/application/crm/leads";
import { groupByStage, LEAD_STAGES, STAGE_LABELS, type LeadStage } from "@/domain/lead/lead";
import { pluralize } from "@/domain/shared/format";
import { getDeps } from "@/infrastructure/container";
import { LeadBoard } from "@/components/crm/lead-board";
import { LeadList } from "@/components/crm/lead-list";
import { PageHeader } from "@/components/crm/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { TextInput } from "@/components/ui/form";
import { CollapsibleFilters } from "@/components/ui/collapsible-filters";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { loadOrRedirect, requireStaffPage } from "../_lib/guard";
import { FilterForm } from "@/components/ui/filter-form";
import { AutoSubmitSelect } from "@/components/ui/auto-submit-select";

export const metadata: Metadata = { title: "Prospects" };

type SearchParams = Promise<Record<string, string | undefined>>;

export default async function LeadsPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireStaffPage("/crm/prospects");
  const params = await searchParams;
  const view = params.vue === "liste" ? "list" : "board";
  const stage = LEAD_STAGES.find((value) => value === params.etape) as LeadStage | undefined;
  const q = params.q?.trim() || undefined;
  const agentId = session.role === "admin" ? params.agent || undefined : undefined;

  const deps = getDeps();
  const now = new Date();
  const [cards, agents] = await loadOrRedirect(() => Promise.all([listLeads(deps, session, { q, stage, agentId }), listAgentOptions(deps, session)]));
  const grouped = groupByStage(cards.map((card) => ({ ...card, stage: card.lead.stage })));
  const isAdmin = session.role === "admin";
  const filtered = Boolean(q || stage || agentId);

  const tab = (value: "board" | "list", label: string, icon: string, href: string) => (
    <Link
      href={href}
      aria-current={view === value ? "page" : undefined}
      className={cn("flex items-center gap-1.5 rounded-md px-space-md py-1.5 font-label-md text-label-md", view === value ? "bg-surface-container-lowest font-semibold text-module shadow-sm" : "text-on-surface-variant hover:text-on-surface")}
    >
      <Icon name={icon} className="text-[18px]" />
      {label}
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Prospects"
        subtitle={`${pluralize(cards.length, "prospect")}${isAdmin ? " dans l'agence" : ""}`}
        actions={
          <>
            <div className="inline-flex rounded-lg bg-surface-container-low p-1">
              {tab("board", "Pipeline", "view_kanban", "/crm/prospects")}
              {tab("list", "Liste", "view_list", "/crm/prospects?vue=liste")}
            </div>
            <ButtonLink href="/crm/prospects/nouveau">
              <Icon name="person_add" className="text-[20px]" />
              Nouveau prospect
            </ButtonLink>
          </>
        }
      />

      <CollapsibleFilters activeCount={[q, stage, agentId].filter(Boolean).length} className="mb-space-md">
      <FilterForm className="card relative grid gap-space-sm overflow-hidden p-space-md sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_auto]">
        <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-module to-module/30" />
        {view === "list" && <input type="hidden" name="vue" value="liste" />}
        <TextInput name="q" placeholder="Nom, téléphone ou e-mail" defaultValue={q} aria-label="Rechercher un prospect" />
        <AutoSubmitSelect name="etape" defaultValue={stage ?? ""} aria-label="Étape">
          <option value="">Toutes les étapes</option>
          {LEAD_STAGES.map((value) => (
            <option key={value} value={value}>{STAGE_LABELS[value]}</option>
          ))}
        </AutoSubmitSelect>
        {isAdmin ? (
          <AutoSubmitSelect name="agent" defaultValue={agentId ?? ""} aria-label="Agent">
            <option value="">Tous les agents</option>
            {agents.filter((agent) => agent.role === "agent").map((agent) => (
              <option key={agent.id} value={agent.id}>{agent.fullName}</option>
            ))}
          </AutoSubmitSelect>
        ) : (
          <span className="hidden lg:block" />
        )}
        <div className="flex gap-space-sm">
          <Button type="submit" variant="secondary">Filtrer</Button>
          {filtered && <ButtonLink href={view === "list" ? "/crm/prospects?vue=liste" : "/crm/prospects"} variant="ghost">Effacer</ButtonLink>}
        </div>
      </FilterForm>
      </CollapsibleFilters>

      {cards.length === 0 ? (
        <EmptyState
          icon="groups"
          title={filtered ? "Aucun prospect ne correspond" : "Aucun prospect pour le moment"}
          description={filtered ? "Modifiez ou effacez les filtres." : "Les demandes du site arrivent ici automatiquement. Vous pouvez aussi ajouter un contact reçu par téléphone ou WhatsApp."}
          action={<ButtonLink href="/crm/prospects/nouveau">Ajouter un prospect</ButtonLink>}
        />
      ) : view === "board" ? (
        <LeadBoard grouped={grouped} now={now} showAgent={isAdmin} />
      ) : (
        <LeadList cards={cards} now={now} showAgent={isAdmin} />
      )}
    </>
  );
}
