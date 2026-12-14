import Link from "next/link";
import type { LeadCard as LeadCardData } from "@/application/crm/leads";
import { describeCriteria } from "@/domain/lead/criteria";
import { SOURCE_ICONS, SOURCE_LABELS, STAGE_LABELS, leadTemperature, type SearchCriteria } from "@/domain/lead/lead";
import { formatRelativeFr, telLink, whatsappLink } from "@/domain/shared/format";
import { ACCENT, STAGE_ACCENTS, STAGE_ICONS } from "@/components/ui/accent";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { TemperatureBadge } from "./badges";

interface Props {
  cards: readonly LeadCardData[];
  now: Date;
  showAgent: boolean;
}

const COLUMNS = "xl:grid xl:items-center xl:gap-space-md";
const WITH_AGENT = "xl:grid-cols-[minmax(0,1.5fr)_164px_minmax(0,2fr)_132px_minmax(0,0.8fr)_112px]";
const WITHOUT_AGENT = "xl:grid-cols-[minmax(0,1.5fr)_164px_minmax(0,2fr)_132px_112px]";

/**
 * Prospects as a compact table (stacked on small screens). The whole row opens the prospect; the phone number and the
 * WhatsApp button sit above that link so an agent can call straight from the list.
 */
export function LeadList({ cards, now, showAgent }: Props) {
  const columns = cn(COLUMNS, showAgent ? WITH_AGENT : WITHOUT_AGENT);
  return (
    <div className="card">
      {/* Stays under the 64 px top bar while the list scrolls. */}
      <div
        aria-hidden
        className={cn("sticky top-16 z-10 hidden rounded-t-2xl border-b border-outline-variant/40 bg-surface-container-low px-space-md py-2.5 font-label-sm text-label-sm text-on-surface-variant", columns)}
      >
        <span>Prospect</span>
        <span>Téléphone</span>
        <span>Recherche</span>
        <span>Étape</span>
        {showAgent && <span>Agent</span>}
        <span className="text-right">Dernier contact</span>
      </div>
      <ul className="divide-y divide-outline-variant/30">
        {cards.map((card) => (
          <LeadRow key={card.lead.id} data={card} now={now} showAgent={showAgent} columns={columns} />
        ))}
      </ul>
    </div>
  );
}

/** "Achat" is only the form's default: without any other criterion it says nothing about what the prospect wants. */
const hasCriteria = ({ propertyTypes, cityIds, budgetMin, budgetMax, minRooms, minArea }: SearchCriteria) =>
  propertyTypes.length > 0 || cityIds.length > 0 || Boolean(budgetMin || budgetMax || minRooms || minArea);

function LeadRow({ data: { lead, listing, agentName }, now, showAgent, columns }: { data: LeadCardData; now: Date; showAgent: boolean; columns: string }) {
  const accent = STAGE_ACCENTS[lead.stage];
  const criteria = hasCriteria(lead.criteria) ? describeCriteria(lead.criteria) : "";
  const request = listing ? listing.title : lead.message;
  return (
    <li
      className={cn(
        "group relative flex flex-wrap items-center gap-x-space-md gap-y-1.5 overflow-hidden px-space-md py-2.5 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-module/[0.04] xl:first:rounded-t-none",
        columns,
      )}
    >
      <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", ACCENT[accent].bar)} />
      <div className="flex w-full min-w-0 items-center gap-2.5 xl:w-auto">
        <Avatar name={lead.fullName} size={32} />
        <div className="flex min-w-0 items-center gap-2 xl:flex-col xl:items-start xl:gap-0.5">
          <Link
            href={`/crm/prospects/${lead.id}`}
            title={lead.fullName}
            className="min-w-0 max-w-full truncate font-label-md text-[13px] font-semibold capitalize text-on-surface after:absolute after:inset-0 group-hover:text-module"
          >
            {lead.fullName}
          </Link>
          <TemperatureBadge short temperature={leadTemperature(lead)} className="shrink-0 whitespace-nowrap" />
        </div>
      </div>

      <div className="order-2 flex min-w-0 items-center gap-1 xl:order-none">
        {lead.phone ? (
          <>
            <a href={telLink(lead.phone)} aria-label={`Appeler ${lead.fullName}`} className="relative z-[1] truncate py-1 font-body-sm text-body-sm font-medium text-action hover:underline">
              {lead.phone}
            </a>
            <a
              href={whatsappLink(lead.phone)}
              target="_blank"
              rel="noreferrer"
              aria-label={`Écrire à ${lead.fullName} sur WhatsApp`}
              title="WhatsApp"
              className="relative z-[1] flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-100"
            >
              <Icon name="chat" className="text-[17px]" />
            </a>
          </>
        ) : (
          <span className="font-body-sm text-body-sm text-on-surface-variant">—</span>
        )}
      </div>

      <div className="order-1 w-full min-w-0 xl:order-none xl:w-auto">
        {request && (
          <p title={request} className="truncate font-body-sm text-body-sm text-on-surface">
            {listing && <span className="mr-1.5 rounded bg-surface-container-low px-1 font-mono text-[11px] font-semibold">{listing.ref}</span>}
            {request}
          </p>
        )}
        {(criteria || !request) && (
          <p title={criteria || undefined} className="truncate font-label-md text-label-md text-on-surface-variant">{criteria || "Recherche générale"}</p>
        )}
      </div>

      <div className="order-3 ml-auto xl:order-none xl:ml-0">
        <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 font-label-sm text-label-sm", ACCENT[accent].tile)}>
          <Icon name={STAGE_ICONS[lead.stage]} className="text-[14px]" />
          {STAGE_LABELS[lead.stage]}
        </span>
      </div>

      {showAgent && (
        <span title={`Agent : ${agentName}`} className="order-4 w-[55%] min-w-0 xl:order-none truncate font-body-sm text-body-sm capitalize xl:w-auto text-on-surface-variant">{agentName}</span>
      )}

      <span title={`Source : ${SOURCE_LABELS[lead.source]}`} className="order-5 ml-auto inline-flex items-center justify-end xl:order-none gap-1 whitespace-nowrap font-label-sm text-label-sm text-on-surface-variant xl:ml-0">
        <Icon name={SOURCE_ICONS[lead.source]} className="text-[14px]" />
        <span className="sr-only">{SOURCE_LABELS[lead.source]}, </span>
        {formatRelativeFr(new Date(lead.lastContactAt ?? lead.createdAt), now)}
      </span>
    </li>
  );
}
