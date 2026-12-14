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

/** Pipeline card: left edge in the stage colour, avatar + name + temperature, what they want, then source, last contact and agent on one line. */
export function LeadCard({ data: { lead, listing, agentName }, now, showAgent }: Props) {
  const edge = ACCENT_SURFACE[STAGE_ACCENTS[lead.stage]].edge;
  return (
    <article
      className={cn(
        "group rounded-xl border border-l-4 border-outline-variant/40 bg-surface-container-lowest p-2.5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md",
        edge,
      )}
    >
      <Link href={`/crm/prospects/${lead.id}`} className="block">
        <div className="flex items-center gap-2">
          <Avatar name={lead.fullName} size={28} />
          <p title={lead.fullName} className="min-w-0 flex-1 truncate font-label-md text-[13px] font-semibold capitalize text-on-surface group-hover:text-module">{lead.fullName}</p>
          <TemperatureBadge short temperature={leadTemperature(lead)} className="shrink-0 whitespace-nowrap" />
        </div>
        <p className="mt-1.5 line-clamp-2 font-body-sm text-body-sm text-on-surface-variant">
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

      <div className="mt-1.5 flex items-center gap-x-space-sm font-label-sm text-label-sm text-on-surface-variant">
        <span className="inline-flex shrink-0 items-center gap-1" title={`Source : ${SOURCE_LABELS[lead.source]}`}>
          <Icon name={SOURCE_ICONS[lead.source]} className="text-[14px]" />
          <span className="sr-only">{SOURCE_LABELS[lead.source]}, </span>
          {formatRelativeFr(new Date(lead.lastContactAt ?? lead.createdAt), now)}
        </span>
        {showAgent && (
          <span className="ml-auto inline-flex min-w-0 items-center gap-1" title={`Agent : ${agentName}`}>
            <Icon name="person" className="shrink-0 text-[14px]" />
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
