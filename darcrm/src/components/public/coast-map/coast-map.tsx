"use client";

import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import type { CityCount } from "@/application/ports";
import { cityLabel } from "@/domain/shared/locations";
import { pluralize } from "@/domain/shared/format";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/icon";
import { MAP_HEIGHT, MAP_VIEWS, MAP_WIDTH, type MapViewId } from "./geometry";
import { CALLOUT_HEIGHT, CALLOUT_WIDTH, buildPins, calloutRect, labelRect, labelText, labelWidth, placeLabels, viewForCity, type MapPin } from "./model";

// SVG paint cannot read Tailwind tokens; these match primary / primary-container / surface in tailwind.config.ts.
const NAVY = "#0b1f3a";
const BLUE = "#17407c";
const LAND = "#f5f7fa";
const COAST = "#8fa9cc";
const SHELF = "#a9c3e3";
const INK = "#17314f";

interface CoastMapProps {
  counts: readonly CityCount[];
  /** Selected area, "" for none. */
  cityId: string;
  onCityChange: (cityId: string) => void;
  className?: string;
}

const activateOnKey = (action: () => void) => (event: KeyboardEvent) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    action();
  }
};

export function CoastMap({ counts, cityId, onCityChange, className }: CoastMapProps) {
  const [viewId, setViewId] = useState<MapViewId>(() => (cityId ? viewForCity(cityId) : "region"));

  // Picking an area from the search sentence must bring its pin into view.
  useEffect(() => {
    if (cityId) setViewId(viewForCity(cityId));
  }, [cityId]);

  const pins = useMemo(() => buildPins(viewId, counts), [viewId, counts]);
  const selected = pins.find((pin) => pin.id === cityId && pin.kind === "city");
  const callout = selected ? calloutRect(selected, pins.filter((pin) => pin !== selected)) : undefined;
  const labels = useMemo(() => placeLabels(pins, callout ? [callout] : []), [pins, callout]);
  const view = MAP_VIEWS[viewId];

  const choose = (pin: MapPin) => {
    if (pin.kind === "cluster") setViewId("grand-tunis");
    else onCityChange(pin.id === cityId ? "" : pin.id);
  };

  const controlClass =
    "flex h-10 w-10 items-center justify-center text-on-surface transition-colors hover:bg-surface-container-low disabled:text-outline-variant disabled:hover:bg-transparent";

  return (
    <div
      className={cn("relative w-full overflow-hidden rounded-[22px] border border-white/30 bg-gradient-to-br from-[#dce8f5] to-[#bdd2ea] shadow-xl ring-4 ring-white/10", className)}
      style={{ aspectRatio: `${MAP_WIDTH} / ${MAP_HEIGHT}` }}
    >
      <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} role="group" aria-label="Carte des biens par zone" className="absolute inset-0 h-full w-full" fontFamily="Inter, system-ui, sans-serif">
        <defs>
          <filter id="coast-callout-shadow" x="-20%" y="-30%" width="140%" height="190%">
            <feDropShadow dx="0" dy="5" stdDeviation="6" floodColor={NAVY} floodOpacity="0.24" />
          </filter>
          <filter id="coast-label-shadow" x="-10%" y="-30%" width="120%" height="180%">
            <feDropShadow dx="0" dy="1.5" stdDeviation="1.5" floodColor={NAVY} floodOpacity="0.18" />
          </filter>
        </defs>
        <path d={view.land} fill="none" stroke={SHELF} strokeOpacity=".3" strokeWidth="22" strokeLinejoin="round" />
        <path d={view.land} fill="none" stroke={SHELF} strokeOpacity=".4" strokeWidth="11" strokeLinejoin="round" />
        <path d={view.land} fill={LAND} stroke={COAST} strokeWidth="1.2" strokeLinejoin="round" />

        {pins.map((pin) => {
          const isSelected = pin.kind === "city" && pin.id === cityId;
          const label = labels.get(pin.id);
          const name = pin.kind === "cluster" ? `${pin.label}, ${pluralize(pin.count, "bien")}. Zoomer sur les communes` : `${pin.label}, ${pluralize(pin.count, "bien")}`;
          return (
            <g
              key={pin.id}
              role="button"
              tabIndex={0}
              aria-label={name}
              aria-pressed={pin.kind === "city" ? isSelected : undefined}
              onClick={() => choose(pin)}
              onKeyDown={activateOnKey(() => choose(pin))}
              className="cursor-pointer outline-none [&:focus-visible>circle:nth-of-type(2)]:stroke-[#7ea5e0]"
            >
              <circle cx={pin.x} cy={pin.y} r={Math.max(pin.radius + 8, 16)} fill="transparent" />
              {isSelected && <circle cx={pin.x} cy={pin.y} r="28" fill="#2457a6" fillOpacity=".15" />}
              <circle cx={pin.x} cy={pin.y} r={isSelected ? 10 : pin.radius} fill={isSelected ? BLUE : pin.kind === "cluster" ? NAVY : BLUE} stroke="#fff" strokeWidth={isSelected ? 3.5 : 2.5} />
              {pin.kind === "cluster" && (
                <text x={pin.x} y={pin.y} dy=".35em" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff" pointerEvents="none">
                  {pin.count}
                </text>
              )}
              {label && !isSelected && (() => {
                const box = labelRect(label, labelWidth(pin));
                return (
                  <g pointerEvents="none">
                    <rect x={box.x} y={box.y} width={box.width} height={box.height} rx="6" fill="#fff" stroke={COAST} strokeWidth="1.2" filter="url(#coast-label-shadow)" />
                    <text x={box.x + box.width / 2} y={box.y + box.height / 2} dy=".35em" textAnchor="middle" fontSize="12" fontWeight="600" fill={INK}>
                      {labelText(pin)}
                    </text>
                  </g>
                );
              })()}
            </g>
          );
        })}

        {selected && callout && (
          <g pointerEvents="none">
            <rect x={callout.x} y={callout.y} width={CALLOUT_WIDTH} height={CALLOUT_HEIGHT} rx="12" fill="#fff" filter="url(#coast-callout-shadow)" />
            <text x={callout.x + 12} y={callout.y + 19} fontSize="13.5" fontWeight="650" fill={NAVY}>
              {cityLabel(selected.id)}
            </text>
            <text x={callout.x + 12} y={callout.y + 35} fontSize="11.5" fill="#64748b">
              {pluralize(selected.count, "bien")}
            </text>
          </g>
        )}
      </svg>

      {viewId === "grand-tunis" && (
        <button
          type="button"
          onClick={() => setViewId("region")}
          className="absolute left-3 top-3 flex h-9 items-center gap-1 rounded-full border border-outline-variant bg-surface-container-lowest pl-2 pr-3 font-label-md text-label-md font-semibold text-on-surface shadow-md hover:bg-surface-container-low"
        >
          <Icon name="arrow_back" className="text-[18px]" />
          Toute la côte
        </button>
      )}

      <div className="absolute right-3 top-3 flex flex-col overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-md">
        <button type="button" aria-label="Zoomer sur Grand Tunis" disabled={viewId === "grand-tunis"} onClick={() => setViewId("grand-tunis")} className={controlClass}>
          <Icon name="add" className="text-[22px]" />
        </button>
        <button type="button" aria-label="Voir toute la côte" disabled={viewId === "region"} onClick={() => setViewId("region")} className={cn(controlClass, "border-t border-outline-variant/40")}>
          <Icon name="remove" className="text-[22px]" />
        </button>
      </div>
    </div>
  );
}
