import Link from "next/link";
import { roomsLabel, PROPERTY_TYPE_PLURALS, type PropertyType, type TransactionType } from "@/domain/listing/catalog";
import type { LadderRung, PriceLadder } from "@/domain/listing/price-ladder";
import { formatAmount, pluralize } from "@/domain/shared/format";
import { CenteredScroller } from "./centered-scroller";

const SPAN = 200;
const MARGIN_X = 120;
const HEIGHT = 262;
const DECK = 100;
const BASE = 224;
const ARCH_RISE = 98;

interface PriceBridgeProps {
  ladder: PriceLadder;
  /** "à Hammamet", "aux Berges du Lac". */
  place: string;
  propertyType: PropertyType;
  transaction: TransactionType;
}

function rungDetails(rung: LadderRung): string {
  return [rung.rooms > 0 ? roomsLabel(rung.rooms) : null, rung.builtArea > 0 ? `${rung.builtArea} m²` : null].filter(Boolean).join(" · ");
}

/**
 * Each pier of the bridge is a listing of the same city, type and transaction, ordered by price:
 * a visitor sees at a glance where this one sits and can step to its neighbours.
 */
export function PriceBridge({ ladder, place, propertyType, transaction }: PriceBridgeProps) {
  const { rungs, currentIndex, rank } = ladder;
  const width = MARGIN_X * 2 + (rungs.length - 1) * SPAN;
  const xs = rungs.map((_, index) => MARGIN_X + index * SPAN);

  const piers: number[] = [];
  for (let x = MARGIN_X - SPAN * (Math.floor(MARGIN_X / SPAN) + 1); x <= width + SPAN; x += SPAN) piers.push(x);

  const adjective = rank.side === "cheapest" ? "moins cher" : "plus cher";
  const rent = transaction === "rent";

  return (
    <section aria-labelledby="price-position" className="-mb-space-xl mt-space-xl bg-gradient-to-br from-primary to-[#14305a] pt-[52px] text-on-primary lg:pt-[76px]">
      <div className="mx-auto max-w-[1200px] px-space-md lg:px-gutter-desktop">
        <h2 id="price-position" className="max-w-[900px] text-balance font-display text-[26px] font-medium leading-[42px] tracking-tight text-inverse-primary/80 md:text-[38px] md:leading-[58px]">
          Ce bien est{" "}
          <span className="rounded-t-lg border-b-2 border-[#7ea5e0] bg-white/10 px-2 text-on-primary">
            le {rank.position > 1 && <>{rank.position}<sup className="text-[0.6em]">e</sup> </>}
            {adjective}
          </span>{" "}
          des {rank.of} {PROPERTY_TYPE_PLURALS[propertyType]} {place}.
        </h2>
        <p className="mt-2 font-body-md text-body-md text-inverse-primary/70">
          Cliquez une pile pour ouvrir le bien voisin. Prix en TND{rent ? " par mois" : ""}, du moins cher au plus cher.
        </p>
      </div>

      <CenteredScroller focus={xs[currentIndex]! / width} className="mt-space-xl overflow-x-auto lg:mt-11">
        <svg
          viewBox={`0 0 ${width} ${HEIGHT}`}
          role="group"
          aria-label={`Position du prix parmi ${pluralize(rank.of, "bien")}`}
          className="mx-auto block w-full min-w-[760px] max-w-[1440px]"
          fontFamily="Inter, system-ui, sans-serif"
        >
          <defs>
            <linearGradient id="bridge-sea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#7ea5cf" stopOpacity=".24" />
              <stop offset="1" stopColor="#7ea5cf" stopOpacity=".04" />
            </linearGradient>
          </defs>
          <rect x="0" y={BASE - 10} width={width} height={HEIGHT - BASE + 10} fill="url(#bridge-sea)" />

          {piers.slice(0, -1).map((from, index) => {
            const to = piers[index + 1]!;
            const middle = (from + to) / 2;
            return (
              <g key={from} fill="none" stroke="#fff">
                <path d={`M${from} ${BASE}A${SPAN / 2} ${ARCH_RISE} 0 0 1 ${to} ${BASE}`} strokeOpacity=".4" strokeWidth="1.3" />
                <path d={`M${from + 11} ${BASE}A${SPAN / 2 - 11} ${ARCH_RISE - 11} 0 0 1 ${to - 11} ${BASE}`} strokeOpacity=".18" strokeWidth="1.1" />
                <path d={`M${middle - 34} ${BASE + 14}h68M${middle - 18} ${BASE + 26}h36`} strokeOpacity=".16" strokeWidth="1.4" strokeLinecap="round" />
              </g>
            );
          })}
          {piers.map((x) => (
            <path key={x} d={`M${x} ${DECK + 8}V${BASE + 8}`} stroke="#fff" strokeOpacity=".5" strokeWidth="1.6" />
          ))}
          <path d={`M0 ${DECK}H${width}`} stroke="#fff" strokeOpacity=".92" strokeWidth="2.6" />
          <path d={`M0 ${DECK + 8}H${width}`} stroke="#fff" strokeOpacity=".3" />

          {rungs.map((rung, index) => {
            const x = xs[index]!;
            const current = index === currentIndex;
            const content = (
              <>
                <rect x={x - SPAN / 2 + 8} y="30" width={SPAN - 16} height={DECK + 30} fill="transparent" />
                {current ? (
                  <>
                    <circle cx={x} cy={DECK} r="24" fill="#7ea5e0" fillOpacity=".26" />
                    <circle cx={x} cy={DECK} r="12" fill="#fff" />
                    <circle cx={x} cy={DECK} r="4.5" fill="#17407c" />
                  </>
                ) : (
                  <circle cx={x} cy={DECK} r="7" fill="#0b1f3a" stroke="#fff" strokeWidth="2" />
                )}
                <text x={x} y={DECK - 46} textAnchor="middle" fontSize="17" fontWeight="600" fill={current ? "#fff" : "#b9c7dc"}>
                  {formatAmount(rung.price)}
                </text>
                <text x={x} y={DECK - 25} textAnchor="middle" fontSize="14" fill={current ? "#cfe0f7" : "#8ea3c0"}>
                  {rungDetails(rung)}
                </text>
              </>
            );
            return current ? (
              <g key={rung.slug} aria-current="true">
                {content}
              </g>
            ) : (
              <Link key={rung.slug} href={`/annonces/${rung.slug}`} aria-label={`${formatAmount(rung.price)} TND, ${rungDetails(rung)}. Voir ce bien`}>
                {content}
              </Link>
            );
          })}
        </svg>
      </CenteredScroller>
    </section>
  );
}
