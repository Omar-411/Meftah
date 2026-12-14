import type { LeadCard as LeadCardData } from "@/application/crm/leads";
import { LEAD_STAGES, STAGE_LABELS, type LeadStage } from "@/domain/lead/lead";
import { pluralize } from "@/domain/shared/format";
import { ACCENT, ACCENT_SURFACE, STAGE_ACCENTS, STAGE_ICONS } from "@/components/ui/accent";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { LeadCard } from "./lead-card";

interface Props {
  grouped: Readonly<Record<LeadStage, readonly LeadCardData[]>>;
  now: Date;
  showAgent: boolean;
}

/**
 * Pipeline board. It never grows past the window: each column scrolls on its own, so the stage names stay visible.
 * Stages without prospects shrink to a thin strip and leave their width to the others.
 * "relative" on the scroll areas keeps the visually hidden elements inside the cards from stretching the page.
 */
export function LeadBoard({ grouped, now, showAgent }: Props) {
  return (
    <div className="relative -mx-space-md flex max-h-[calc(100dvh-5.5rem)] min-h-[320px] gap-space-sm overflow-x-auto px-space-md pb-space-sm [scrollbar-width:thin]">
      {LEAD_STAGES.map((stage) =>
        grouped[stage].length === 0 ? (
          <EmptyStage key={stage} stage={stage} />
        ) : (
          <StageColumn key={stage} stage={stage} cards={grouped[stage]} now={now} showAgent={showAgent} />
        ),
      )}
    </div>
  );
}

function StageColumn({ stage, cards, now, showAgent }: { stage: LeadStage; cards: readonly LeadCardData[]; now: Date; showAgent: boolean }) {
  const accent = STAGE_ACCENTS[stage];
  const colors = ACCENT[accent];
  return (
    <section
      aria-label={`${STAGE_LABELS[stage]} : ${pluralize(cards.length, "prospect")}`}
      className={cn("flex min-h-0 min-w-[264px] flex-1 flex-col overflow-hidden rounded-2xl", ACCENT_SURFACE[accent].soft)}
    >
      <span aria-hidden className={cn("h-1 shrink-0 bg-gradient-to-r", colors.strip)} />
      <h2 className="flex shrink-0 items-center gap-2 px-space-md py-2.5">
        <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg", colors.tile)}>
          <Icon name={STAGE_ICONS[stage]} className="text-[17px]" />
        </span>
        <span className="min-w-0 flex-1 truncate font-label-md text-[13px] font-semibold text-on-surface">{STAGE_LABELS[stage]}</span>
        <span className={cn("flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[11px] font-bold", colors.solid)}>{cards.length}</span>
      </h2>
      <ul className="relative min-h-0 flex-1 space-y-space-sm overflow-y-auto px-space-sm pb-space-sm pt-0.5 [scrollbar-width:thin]">
        {cards.map((card) => (
          <li key={card.lead.id}>
            <LeadCard data={card} now={now} showAgent={showAgent} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function EmptyStage({ stage }: { stage: LeadStage }) {
  const accent = STAGE_ACCENTS[stage];
  const colors = ACCENT[accent];
  return (
    <section
      aria-label={`${STAGE_LABELS[stage]} : aucun prospect`}
      title={`${STAGE_LABELS[stage]} : aucun prospect`}
      className={cn("flex w-12 shrink-0 flex-col items-center gap-space-sm overflow-hidden rounded-2xl", ACCENT_SURFACE[accent].soft)}
    >
      <span aria-hidden className={cn("h-1 w-full shrink-0 bg-gradient-to-r", colors.strip)} />
      <span className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg", colors.tile)}>
        <Icon name={STAGE_ICONS[stage]} className="text-[17px]" />
      </span>
      <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-surface-container-lowest px-1.5 text-[11px] font-bold text-on-surface-variant">0</span>
      <h2 className="whitespace-nowrap font-label-md text-[13px] font-semibold text-on-surface-variant [writing-mode:vertical-rl]">{STAGE_LABELS[stage]}</h2>
    </section>
  );
}
