import type { Metadata } from "next";
import Link from "next/link";
import { getRequestInbox, REQUEST_TAB_LABELS, REQUEST_TABS, type RequestTab } from "@/application/crm/requests";
import { getDeps } from "@/infrastructure/container";
import { PageHeader } from "@/components/crm/page-header";
import { RequestCard } from "@/components/crm/request-card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { loadOrRedirect, requireStaffPage } from "../_lib/guard";

export const metadata: Metadata = { title: "Demandes" };

/** URL value → tab; the URL stays French and readable. */
const TAB_PARAMS: Record<RequestTab, string> = { todo: "a-traiter", handled: "traitees", archived: "archivees", all: "toutes" };

const EMPTY: Record<RequestTab, { title: string; description: string }> = {
  todo: { title: "Aucune demande en attente", description: "Vous avez répondu à tout le monde. Les nouveaux messages du site arriveront ici." },
  handled: { title: "Aucune demande traitée", description: "Les demandes marquées comme traitées apparaîtront ici." },
  archived: { title: "Aucune demande archivée", description: "Archivez les messages sans suite (doublons, spam…)." },
  all: { title: "Aucune demande pour le moment", description: "Quand un visiteur écrit depuis une annonce, son message apparaît ici." },
};

export default async function RequestsPage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const session = await requireStaffPage("/crm/demandes");
  const { onglet } = await searchParams;
  const tab = REQUEST_TABS.find((value) => TAB_PARAMS[value] === onglet) ?? "todo";
  const now = new Date();
  const inbox = await loadOrRedirect(() => getRequestInbox(getDeps(), session, tab));

  return (
    <>
      <PageHeader
        title="Demandes"
        subtitle="Les messages envoyés depuis les annonces du site. Répondez, puis marquez-les comme traitées."
      />

      <nav aria-label="Filtrer les demandes" className="mb-space-md flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-surface-container-low p-1">
        {REQUEST_TABS.map((value) => (
          <Link
            key={value}
            href={value === "todo" ? "/crm/demandes" : `/crm/demandes?onglet=${TAB_PARAMS[value]}`}
            aria-current={tab === value ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-space-md py-1.5 font-label-md text-label-md transition-colors",
              tab === value ? "bg-surface-container-lowest font-semibold text-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface",
            )}
          >
            {REQUEST_TAB_LABELS[value]}
            <span
              className={cn(
                "rounded-full px-1.5 text-[11px] font-bold",
                value === "todo" && inbox.counts.todo > 0 ? "bg-error text-on-error" : "bg-surface-container-high text-on-surface-variant",
              )}
            >
              {inbox.counts[value]}
            </span>
          </Link>
        ))}
      </nav>

      {inbox.items.length === 0 ? (
        <EmptyState icon={tab === "todo" ? "mark_email_read" : "inbox"} title={EMPTY[tab].title} description={EMPTY[tab].description} />
      ) : (
        <div className="max-w-4xl space-y-space-md">
          {inbox.items.map((request) => (
            <RequestCard key={request.lead.id} request={request} now={now} showAgent={session.role === "admin"} />
          ))}
        </div>
      )}
    </>
  );
}
