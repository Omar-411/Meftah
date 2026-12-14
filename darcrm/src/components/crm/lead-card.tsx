import Link from "next/link";
import type { LeadCard as LeadCardData } from "@/application/crm/leads";
import { SOURCE_ICONS, SOURCE_LABELS, isOpenStage, leadTemperature } from "@/domain/lead/lead";
import { TemperatureBadge } from "./badges";
import { formatRelativeFr } from "@/domain/shared/format";
import { ACCENT_SURFACE, STAGE_ACCENTS } from "@/components/ui/accent";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { StageQuickSelect } from "./stage-quick-select";

interface Props {
  data: LeadCardData;
  now: Date;
  showAgent: boolean;
}

/** Pipeline card: left edge in the stage colour, avatar + name + temperature, then what they want and the last contact. */
export function LeadCard({ data: { lead, listing, agentName }, now, showAgent }: Props) {
  const edge = ACCENT_SURFACE[STAGE_ACCENTS[lead.stage]].edge;
  return (
    <article
      className={cn(
        "group rounded-xl border border-l-4 border-outline-variant/40 bg-surface-container-lowest p-space-md shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md",
        edge,
      )}
    >
      <Link href={`/crm/prospects/${lead.id}`} className="block">
        <div className="flex items-start gap-2.5">
          <Avatar name={lead.fullName} size={32} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-label-md text-[13px] font-semibold capitalize text-on-surface group-hover:text-module">{lead.fullName}</p>
            <TemperatureBadge temperature={leadTemperature(lead)} className="mt-0.5 px-1.5" />
          </div>
        </div>
        <p className="mt-space-sm line-clamp-2 font-body-sm text-body-sm text-on-surface-variant">
          {listing ? (
            <>
              <span className="mr-1 rounded bg-surface-container-low px-1 font-mono text-[11px] font-semibold text-on-surface">{listing.ref}</span>
              {listing.title}
            </>
          ) : (
            lead.message || "Recherche générale"
          )}
        </p>
      </Link>

      <div className="mt-space-sm flex flex-wrap items-center gap-x-space-sm gap-y-1 border-t border-outline-variant/30 pt-space-sm font-label-sm text-label-sm text-on-surface-variant">
        <span className="inline-flex items-center gap-1" title={SOURCE_LABELS[lead.source]}>
          <Icon name={SOURCE_ICONS[lead.source]} className="text-[14px]" />
          {SOURCE_LABELS[lead.source]}
        </span>
        <span className="inline-flex items-center gap-1">
          <Icon name="schedule" className="text-[14px]" />
          {formatRelativeFr(new Date(lead.lastContactAt ?? lead.createdAt), now)}
        </span>
        {showAgent && (
          <span className="inline-flex min-w-0 items-center gap-1">
            <Icon name="person" className="text-[14px]" />
            <span className="truncate capitalize">{agentName}</span>
          </span>
        )}
      </div>

      {isOpenStage(lead.stage) && (
        <div className="mt-space-sm">
          <StageQuickSelect leadId={lead.id} stage={lead.stage} />
        </div>
      )}
    </article>
  );
}
