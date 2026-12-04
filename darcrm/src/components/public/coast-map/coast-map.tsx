"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { CityCount } from "@/application/ports";
import { cityLabel } from "@/domain/shared/locations";
import { pluralize } from "@/domain/shared/format";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/icon";
import { MAP_HEIGHT, MAP_VIEWS, MAP_WIDTH, type MapViewId } from "./geometry";
import {
  CALLOUT_HEIGHT,
  CALLOUT_WIDTH,
  LABEL_HEIGHT,
  ZOOM_ORIGIN,
  badgeText,
  badgeWidth,
  buildPins,
  calloutRect,
  placeLabels,
  viewForCity,
  type MapPin,
  type Rect,
} from "./model";
import { smoothPath } from "./smooth";

// SVG paint cannot read Tailwind tokens; these match primary / primary-container / surface in tailwind.config.ts.
const NAVY = "#0b1f3a";
const BLUE = "#17407c";
const ACCENT = "#2457a6";
const COAST = "#8fa9cc";
const SHELF = "#9dbbe2";
const INK = "#17314f";
const MUTED = "#5b6b80";

/** Faint italic names on the water: they place the map without competing with the pins. */
const WATER_LABELS: Record<MapViewId, ReadonlyArray<{ text: string; x: number; y: number }>> = {
  region: [
    { text: "Mer Méditerranée", x: 270, y: 44 },
    { text: "Golfe de Hammamet", x: 318, y: 392 },
  ],
  "grand-tunis": [{ text: "Golfe de Tunis", x: 338, y: 430 }],
};
const WATER_LABEL_SIZE = 12.5;
const waterRect = (label: { text: string; x: number; y: number }): Rect => {
  const width = label.text.length * WATER_LABEL_SIZE * 0.52;
  return { x: label.x - width / 2, y: label.y - 12, width, height: 18 };
};

/** Room kept clear of pin labels for the HTML overlays (zoom buttons, back button, hint bar). */
const OVERLAY_RECTS: Record<MapViewId, readonly Rect[]> = {
  region: [
    { x: MAP_WIDTH - 58, y: 0, width: 58, height: 96 },
    { x: 0, y: MAP_HEIGHT - 50, width: 215, height: 50 },
  ],
  "grand-tunis": [
    { x: MAP_WIDTH - 58, y: 0, width: 58, height: 96 },
    { x: 0, y: 0, width: 150, height: 52 },
    { x: 0, y: MAP_HEIGHT - 50, width: 215, height: 50 },
  ],
};

const SMOOTH_LAND: Record<MapViewId, string> = {
  region: smoothPath(MAP_VIEWS.region.land),
  "grand-tunis": smoothPath(MAP_VIEWS["grand-tunis"].land),
};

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
  const [activeId, setActiveId] = useState<string | null>(null);
  // Only animate a zoom the visitor caused, not the first paint.
  const hasZoomed = useRef(false);

  const changeView = (next: MapViewId) => {
    hasZoomed.current = true;
    setActiveId(null);
    setViewId(next);
  };

  // Picking an area from the search sentence must bring its pin into view.
  useEffect(() => {
    if (cityId && viewForCity(cityId) !== viewId) changeView(viewForCity(cityId));
  }, [cityId]);

  const pins = useMemo(() => buildPins(viewId, counts), [viewId, counts]);
  const selected = pins.find((pin) => pin.id === cityId && pin.kind === "city");
  const callout = useMemo(() => (selected ? calloutRect(selected, pins.filter((pin) => pin !== selected)) : undefined), [selected, pins]);
  const labels = useMemo(
    () => placeLabels(pins, [...(callout ? [callout] : []), ...WATER_LABELS[viewId].map(waterRect), ...OVERLAY_RECTS[viewId]]),
    [pins, callout, viewId],
  );
  // On-demand labels (no free spot) are drawn last, so the one being hovered sits on top of everything.
  // The order never depends on the hover itself: moving SVG nodes would replay their entry animation.
  const labelOrder = useMemo(() => [...pins].sort((a, b) => Number(labels.get(a.id)?.onDemand) - Number(labels.get(b.id)?.onDemand)), [pins, labels]);

  const choose = (pin: MapPin) => {
    if (pin.kind === "cluster") changeView("grand-tunis");
    else onCityChange(pin.id === cityId ? "" : pin.id);
  };
  const hoverProps = (pin: MapPin) => ({
    onMouseEnter: () => setActiveId(pin.id),
    onMouseLeave: () => setActiveId((current) => (current === pin.id ? null : current)),
  });

  const zoomClass = !hasZoomed.current ? "coast-view-fade" : viewId === "grand-tunis" ? "coast-zoom-in" : "coast-zoom-out";
  const zoomOrigin = { transformOrigin: `${(ZOOM_ORIGIN.x / MAP_WIDTH) * 100}% ${(ZOOM_ORIGIN.y / MAP_HEIGHT) * 100}%` };

  const controlClass =
    "flex h-10 w-10 items-center justify-center text-primary transition-colors hover:bg-secondary-container disabled:text-outline-variant disabled:hover:bg-transparent";

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-[26px] bg-gradient-to-br from-[#e4eef9] via-[#d3e2f3] to-[#b9cfe9] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.55)] ring-1 ring-white/40",
        className,
      )}
      style={{ aspectRatio: `${MAP_WIDTH} / ${MAP_HEIGHT}` }}
    >
      <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} role="group" aria-label="Carte des biens par zone" className="absolute inset-0 h-full w-full" fontFamily="Inter, system-ui, sans-serif">
        <defs>
          <pattern id="coast-sea-dots" width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="6" cy="6" r="0.9" fill={BLUE} fillOpacity=".11" />
          </pattern>
          <radialGradient id="coast-sea-light" cx="75%" cy="20%" r="75%">
            <stop offset="0" stopColor="#fff" stopOpacity=".55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="coast-land" x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#edf2f8" />
          </linearGradient>
          <radialGradient id="coast-cluster-fill" cx="35%" cy="30%" r="80%">
            <stop offset="0" stopColor="#2f5ea8" />
            <stop offset="1" stopColor={NAVY} />
          </radialGradient>
          <filter id="coast-shelf-blur" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
          <filter id="coast-callout-shadow" x="-20%" y="-30%" width="140%" height="190%">
            <feDropShadow dx="0" dy="8" stdDeviation="9" floodColor={NAVY} floodOpacity="0.22" />
          </filter>
          <filter id="coast-label-shadow" x="-10%" y="-40%" width="120%" height="200%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor={NAVY} floodOpacity="0.16" />
          </filter>
          <filter id="coast-dot-shadow" x="-60%" y="-60%" width="220%" height="220%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.2" floodColor={NAVY} floodOpacity="0.3" />
          </filter>
        </defs>

        <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#coast-sea-dots)" />
        <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#coast-sea-light)" />

        <g key={`land-${viewId}`} className={zoomClass} style={zoomOrigin}>
          <path d={SMOOTH_LAND[viewId]} fill="none" stroke={SHELF} strokeOpacity=".55" strokeWidth="26" strokeLinejoin="round" filter="url(#coast-shelf-blur)" />
          <path d={SMOOTH_LAND[viewId]} fill="none" stroke={SHELF} strokeOpacity=".35" strokeWidth="8" strokeLinejoin="round" />
          <path d={SMOOTH_LAND[viewId]} fill="url(#coast-land)" stroke={COAST} strokeWidth="1.1" strokeLinejoin="round" />
          {WATER_LABELS[viewId].map((label) => (
            <text
              key={label.text}
              x={label.x}
              y={label.y}
              textAnchor="middle"
              style={{ fontFamily: "var(--font-lora), Georgia, serif" }}
              fontStyle="italic"
              fontSize={WATER_LABEL_SIZE}
              letterSpacing=".04em"
              fill={BLUE}
              fillOpacity=".45"
              pointerEvents="none"
            >
              {label.text}
            </text>
          ))}
        </g>

        <g key={`pins-${viewId}`}>
          {pins.map((pin, index) => {
            const isSelected = pin.kind === "city" && pin.id === cityId;
            const name = pin.kind === "cluster" ? `${pin.label}, ${pluralize(pin.count, "bien")}. Zoomer sur les communes` : `${pin.label}, ${pluralize(pin.count, "bien")}`;
            return (
              <g key={pin.id} className="coast-pin-in" style={{ animationDelay: `${160 + Math.min(index, 14) * 40}ms` }}>
                <g
                  role="button"
                  tabIndex={0}
                  aria-label={name}
                  aria-pressed={pin.kind === "city" ? isSelected : undefined}
                  data-active={activeId === pin.id || isSelected || undefined}
                  onClick={() => choose(pin)}
                  onKeyDown={activateOnKey(() => choose(pin))}
                  onFocus={() => setActiveId(pin.id)}
                  onBlur={() => setActiveId((current) => (current === pin.id ? null : current))}
                  {...hoverProps(pin)}
                  className="coast-pin cursor-pointer outline-none"
                >
                  <circle cx={pin.x} cy={pin.y} r={Math.max(pin.radius + 10, 18)} fill="transparent" />
                  <circle className="coast-focus" cx={pin.x} cy={pin.y} r={pin.radius + 6} fill="none" stroke="#7ea5e0" strokeWidth="2.5" />
                  {pin.kind === "cluster" ? (
                    <>
                      <circle className="coast-pulse" cx={pin.x} cy={pin.y} r={pin.radius + 4} fill={ACCENT} fillOpacity=".35" />
                      <circle cx={pin.x} cy={pin.y} r={pin.radius + 7} fill={ACCENT} fillOpacity=".14" />
                      <g className="coast-dot">
                        <circle cx={pin.x} cy={pin.y} r={pin.radius} fill="url(#coast-cluster-fill)" stroke="#fff" strokeWidth="3" filter="url(#coast-dot-shadow)" />
                        <text x={pin.x} y={pin.y} dy=".35em" textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff" pointerEvents="none">
                          {pin.count}
                        </text>
                      </g>
                    </>
                  ) : (
                    <>
                      {isSelected && <circle className="coast-pulse" cx={pin.x} cy={pin.y} r={pin.radius + 2} fill={ACCENT} fillOpacity=".4" />}
                      <g className="coast-dot">
                        <circle cx={pin.x} cy={pin.y} r={pin.radius} fill="#fff" filter="url(#coast-dot-shadow)" />
                        <circle cx={pin.x} cy={pin.y} r={pin.radius - 3} fill={isSelected ? ACCENT : BLUE} />
                        {isSelected && <circle cx={pin.x} cy={pin.y} r={1.8} fill="#fff" />}
                      </g>
                    </>
                  )}
                </g>
              </g>
            );
          })}
        </g>

        <g key={`labels-${viewId}`} aria-hidden="true">
          {labelOrder.map((pin, index) => {
            const placed = labels.get(pin.id);
            const isSelected = pin.kind === "city" && pin.id === cityId;
            const isActive = pin.id === activeId;
            if (!placed || isSelected || (placed.onDemand && !isActive)) return null;
            const { rect } = placed;
            const badge = badgeWidth(pin);
            const isCluster = pin.kind === "cluster";
            return (
              <g
                key={pin.id}
                className={placed.onDemand ? "coast-label-pop" : "coast-pin-in"}
                style={placed.onDemand ? undefined : { animationDelay: `${260 + Math.min(index, 14) * 40}ms` }}
                onClick={() => choose(pin)}
                {...hoverProps(pin)}
                cursor="pointer"
              >
                <rect
                  x={rect.x}
                  y={rect.y}
                  width={rect.width}
                  height={LABEL_HEIGHT}
                  rx={LABEL_HEIGHT / 2}
                  fill={isActive ? NAVY : "#fff"}
                  stroke={isActive ? NAVY : BLUE}
                  strokeOpacity={isActive ? 1 : 0.14}
                  filter="url(#coast-label-shadow)"
                  className="transition-[fill] duration-150"
                />
                <text x={rect.x + 10} y={rect.y + LABEL_HEIGHT / 2} dy=".35em" fontSize="12" fontWeight="600" fill={isActive ? "#fff" : INK}>
                  {pin.label}
                </text>
                <rect
                  x={rect.x + rect.width - 4 - badge}
                  y={rect.y + 4}
                  width={badge}
                  height={LABEL_HEIGHT - 8}
                  rx={(LABEL_HEIGHT - 8) / 2}
                  fill={isActive ? "#fff" : isCluster ? ACCENT : "#e3ecf8"}
                />
                <text
                  x={rect.x + rect.width - 4 - badge / 2}
                  y={rect.y + LABEL_HEIGHT / 2}
                  dy=".35em"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill={isActive ? NAVY : isCluster ? "#fff" : BLUE}
                >
                  {badgeText(pin)}
                </text>
              </g>
            );
          })}
        </g>

        {selected && callout && (
          <g key={selected.id} pointerEvents="none" className="coast-label-pop">
            <rect x={callout.x} y={callout.y} width={CALLOUT_WIDTH} height={CALLOUT_HEIGHT} rx="14" fill="#fff" filter="url(#coast-callout-shadow)" />
            <rect x={callout.x + 10} y={callout.y + 12} width="3" height={CALLOUT_HEIGHT - 24} rx="1.5" fill={ACCENT} />
            <text x={callout.x + 22} y={callout.y + 23} fontSize="14" fontWeight="700" fill={NAVY}>
              {cityLabel(selected.id)}
            </text>
            <text x={callout.x + 22} y={callout.y + 40} fontSize="11.5" fontWeight="500" fill={MUTED}>
              {pluralize(selected.count, "bien")} disponible{selected.count > 1 ? "s" : ""}
            </text>
          </g>
        )}
      </svg>

      {viewId === "grand-tunis" && (
        <button
          type="button"
          onClick={() => changeView("region")}
          className="absolute left-3 top-3 flex h-9 items-center gap-1 rounded-full bg-white/85 pl-2 pr-3.5 font-label-md text-label-md font-semibold text-primary shadow-md ring-1 ring-primary/10 backdrop-blur transition-colors hover:bg-white"
        >
          <Icon name="arrow_back" className="text-[18px]" />
          Toute la côte
        </button>
      )}

      <div className="absolute right-3 top-3 flex flex-col overflow-hidden rounded-2xl bg-white/85 shadow-md ring-1 ring-primary/10 backdrop-blur">
        <button type="button" aria-label="Zoomer sur Grand Tunis" disabled={viewId === "grand-tunis"} onClick={() => changeView("grand-tunis")} className={controlClass}>
          <Icon name="add" className="text-[22px]" />
        </button>
        <span className="mx-2 h-px bg-primary/10" aria-hidden />
        <button type="button" aria-label="Voir toute la côte" disabled={viewId === "region"} onClick={() => changeView("region")} className={controlClass}>
          <Icon name="remove" className="text-[22px]" />
        </button>
      </div>

      {/* Bottom bar: what is picked (or how to pick) on the left, and the search button on the right, so a phone user
          does not have to scroll back up to the form. The map sits inside the search form, so this submits it. */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2 rounded-full bg-white/85 py-1.5 pl-2.5 pr-1.5 shadow-md ring-1 ring-primary/10 backdrop-blur" aria-live="polite">
        {selected ? (
          <>
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#2457a6]" aria-hidden />
            <span className="truncate font-label-md text-label-md font-semibold text-primary">{selected.label}</span>
            <button
              type="button"
              onClick={() => onCityChange("")}
              className="pointer-events-auto flex h-6 items-center gap-0.5 rounded-full bg-secondary-container px-2 font-label-sm text-label-sm font-semibold text-primary-container transition-colors hover:bg-[#c7d7ee]"
            >
              <Icon name="close" className="text-[14px]" />
              Effacer
            </button>
          </>
        ) : (
          <>
            <Icon name="touch_app" className="text-[18px] text-[#2457a6]" />
            <span className="truncate pr-1.5 font-label-md text-label-md font-medium text-on-surface-variant">
              {viewId === "region" ? (
                <>
                  Touchez une zone<span className="max-sm:hidden"> pour la choisir</span>
                </>
              ) : (
                "Choisissez une commune"
              )}
            </span>
          </>
        )}
      </div>
      <button
        type="submit"
        aria-label={selected ? `Voir les biens à ${selected.label}` : "Lancer la recherche"}
        className={cn(
          "pointer-events-auto flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-primary pl-3.5 pr-3 font-label-md text-label-md font-semibold text-white shadow-lg shadow-primary/30 ring-1 ring-white/20 transition hover:bg-[#14305a] active:scale-95 motion-reduce:active:scale-100",
          !selected && "lg:hidden",
        )}
      >
        <Icon name="search" className="text-[18px]" />
        {selected ? `Voir ${pluralize(selected.count, "bien")}` : "Rechercher"}
      </button>
      </div>
    </div>
  );
}
