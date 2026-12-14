import type { LeadStage } from "@/domain/lead/lead";

/**
 * Colour sets for CRM widgets on a white background (same hues as the sidebar modules, see NAV_ACCENTS).
 * Full class strings so Tailwind keeps them. "module" follows the page's module colour (--module).
 */
export type Accent = "module" | "sky" | "rose" | "indigo" | "emerald" | "amber" | "violet" | "teal" | "orange";

export const ACCENT: Record<Accent, { tile: string; solid: string; strip: string; bar: string; text: string; fill: string; fillSoft: string }> = {
  module: { tile: "bg-module/10 text-module", solid: "bg-module text-white", strip: "from-module to-module/30", bar: "bg-module", text: "text-module", fill: "fill-module", fillSoft: "fill-module/30" },
  sky: { tile: "bg-sky-100 text-sky-700", solid: "bg-sky-500 text-white", strip: "from-sky-500 to-sky-300", bar: "bg-sky-500", text: "text-sky-700", fill: "fill-sky-500", fillSoft: "fill-sky-200" },
  rose: { tile: "bg-rose-100 text-rose-700", solid: "bg-rose-500 text-white", strip: "from-rose-500 to-rose-300", bar: "bg-rose-500", text: "text-rose-700", fill: "fill-rose-500", fillSoft: "fill-rose-200" },
  indigo: { tile: "bg-indigo-100 text-indigo-700", solid: "bg-indigo-500 text-white", strip: "from-indigo-500 to-indigo-300", bar: "bg-indigo-500", text: "text-indigo-700", fill: "fill-indigo-500", fillSoft: "fill-indigo-200" },
  emerald: { tile: "bg-emerald-100 text-emerald-700", solid: "bg-emerald-500 text-white", strip: "from-emerald-500 to-emerald-300", bar: "bg-emerald-500", text: "text-emerald-700", fill: "fill-emerald-500", fillSoft: "fill-emerald-200" },
  amber: { tile: "bg-amber-100 text-amber-700", solid: "bg-amber-500 text-white", strip: "from-amber-500 to-amber-300", bar: "bg-amber-500", text: "text-amber-700", fill: "fill-amber-500", fillSoft: "fill-amber-200" },
  violet: { tile: "bg-violet-100 text-violet-700", solid: "bg-violet-500 text-white", strip: "from-violet-500 to-violet-300", bar: "bg-violet-500", text: "text-violet-700", fill: "fill-violet-500", fillSoft: "fill-violet-200" },
  teal: { tile: "bg-teal-100 text-teal-700", solid: "bg-teal-500 text-white", strip: "from-teal-500 to-teal-300", bar: "bg-teal-500", text: "text-teal-700", fill: "fill-teal-500", fillSoft: "fill-teal-200" },
  orange: { tile: "bg-orange-100 text-orange-700", solid: "bg-orange-500 text-white", strip: "from-orange-500 to-orange-300", bar: "bg-orange-500", text: "text-orange-700", fill: "fill-orange-500", fillSoft: "fill-orange-200" },
};

/** Listing quality score colour: red below 50 %, amber below 80 %, green above. */
export const qualityAccent = (percent: number): Accent => (percent < 50 ? "rose" : percent < 80 ? "amber" : "emerald");

/** Column / card extras: a very soft background, a left-border colour and a ring for the count pill. */
export const ACCENT_SURFACE: Record<Exclude<Accent, "module">, { soft: string; edge: string }> = {
  sky: { soft: "bg-sky-50/70", edge: "border-l-sky-500" },
  rose: { soft: "bg-rose-50/70", edge: "border-l-rose-500" },
  indigo: { soft: "bg-indigo-50/70", edge: "border-l-indigo-500" },
  emerald: { soft: "bg-emerald-50/70", edge: "border-l-emerald-500" },
  amber: { soft: "bg-amber-50/70", edge: "border-l-amber-500" },
  violet: { soft: "bg-violet-50/70", edge: "border-l-violet-500" },
  teal: { soft: "bg-teal-50/70", edge: "border-l-teal-500" },
  orange: { soft: "bg-orange-50/70", edge: "border-l-orange-500" },
};

/** One colour and icon per pipeline stage, cold to hot, with lost in red (dashboard pipeline + prospects board). */
export const STAGE_ACCENTS: Record<LeadStage, Exclude<Accent, "module">> = {
  new: "sky",
  contacted: "indigo",
  visit_scheduled: "orange",
  negotiating: "amber",
  closed: "emerald",
  lost: "rose",
};

export const STAGE_ICONS: Record<LeadStage, string> = {
  new: "fiber_new",
  contacted: "call",
  visit_scheduled: "event",
  negotiating: "handshake",
  closed: "verified",
  lost: "cancel",
};
