"use client";

import { useRef, useState } from "react";
import { listWatermarkTargetsAction, refreshAfterWatermarkAction, replaceListingPhotosAction, type WatermarkTarget } from "@/app/actions/crm";
import type { ListingPhoto } from "@/domain/listing/listing";
import { newId } from "@/domain/shared/id";
import { urlToWatermarkedDataUrl } from "@/lib/image";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

/** Photos sent per save: keeps each request well under the 10 MB server-action limit. */
const BATCH_SIZE = 5;

interface Progress {
  readonly listingsDone: number;
  readonly listingsTotal: number;
  readonly photosDone: number;
  readonly photosTotal: number;
  readonly current: string;
}

interface Report {
  readonly stamped: number;
  readonly failures: readonly string[];
  readonly stopped: boolean;
}

/**
 * Admin tool: stamps the agency logo on every real photo of every listing that does not carry it yet.
 * Runs in the browser (same rendering as the photo picker) and saves listing by listing, so it can be stopped and
 * resumed at any time: photos already done are flagged and skipped next time.
 */
export function BulkWatermark() {
  const [targets, setTargets] = useState<readonly WatermarkTarget[] | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  /** Listings left out by the admin (e.g. photos added before photos were flagged, which already carry the logo). */
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const stopRequested = useRef(false);

  const scan = async () => {
    setLoading(true);
    setError(null);
    setReport(null);
    const result = await listWatermarkTargetsAction().catch(() => ({ ok: false as const, message: "Impossible de charger les biens." }));
    setLoading(false);
    if (!result.ok) return setError(result.message);
    setSkipped(new Set());
    setTargets(result.targets);
  };

  const toggle = (id: string) =>
    setSkipped((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const start = async () => {
    const chosen = (targets ?? []).filter((target) => !skipped.has(target.id));
    if (chosen.length === 0) return;
    stopRequested.current = false;
    setReport(null);
    setError(null);
    const photosTotal = chosen.reduce((sum, target) => sum + target.photos.length, 0);
    let photosDone = 0;
    let stamped = 0;
    const failures: string[] = [];

    for (const [listingIndex, target] of chosen.entries()) {
      if (stopRequested.current) break;
      for (let offset = 0; offset < target.photos.length; offset += BATCH_SIZE) {
        if (stopRequested.current) break;
        setProgress({ listingsDone: listingIndex, listingsTotal: chosen.length, photosDone, photosTotal, current: `${target.ref} · ${target.title}` });

        const replacements: Record<string, ListingPhoto> = {};
        let unreadable = 0;
        for (const photo of target.photos.slice(offset, offset + BATCH_SIZE)) {
          try {
            // New id: the server stores photos by id and deletes the replaced URL, which must not be the new image.
            replacements[photo.id] = { ...photo, id: newId("ph"), url: await urlToWatermarkedDataUrl(photo.url), watermarked: true };
          } catch {
            unreadable += 1;
          }
          photosDone += 1;
          setProgress({ listingsDone: listingIndex, listingsTotal: chosen.length, photosDone, photosTotal, current: `${target.ref} · ${target.title}` });
        }
        if (unreadable > 0) failures.push(`${target.ref} : ${unreadable} photo(s) inaccessible(s).`);

        const count = Object.keys(replacements).length;
        if (count === 0) continue;
        const saved = await replaceListingPhotosAction(target.id, replacements).catch(() => ({
          ok: false as const,
          message: "Enregistrement impossible (réseau).",
        }));
        if (saved.ok) stamped += count;
        else {
          failures.push(`${target.ref} : ${saved.message}`);
          break; // the rest of this listing would fail the same way
        }
      }
    }

    const stopped = stopRequested.current;
    setProgress(null);
    setReport({ stamped, failures, stopped });
    setTargets(null);
    if (stamped > 0) await refreshAfterWatermarkAction().catch(() => undefined);
  };

  const running = progress !== null;
  const chosenTargets = targets?.filter((target) => !skipped.has(target.id)) ?? [];
  const photoCount = chosenTargets.reduce((sum, target) => sum + target.photos.length, 0);
  const percent = progress && progress.photosTotal > 0 ? Math.round((progress.photosDone / progress.photosTotal) * 100) : 0;

  return (
    <div className="space-y-space-sm font-body-md text-body-md text-on-surface">
      <p className="text-on-surface-variant">
        Ajoute le logo de l&apos;agence sur toutes les photos des biens qui ne l&apos;ont pas encore. Les photos d&apos;illustration et celles qui ont déjà le
        logo sont ignorées. Gardez cette page ouverte pendant le traitement ; vous pouvez l&apos;arrêter et le reprendre plus tard.
      </p>

      {!running && targets === null && (
        <Button variant="secondary" onClick={() => void scan()} disabled={loading}>
          <Icon name={loading ? "progress_activity" : "search"} className={loading ? "animate-spin text-[18px]" : "text-[18px]"} />
          {loading ? "Recherche…" : "Rechercher les photos sans logo"}
        </Button>
      )}

      {!running &&
        targets !== null &&
        (targets.length === 0 ? (
          <p className="flex items-center gap-2 text-primary">
            <Icon name="check_circle" className="text-[20px]" /> Toutes les photos ont déjà le logo.
          </p>
        ) : (
          <div className="space-y-space-sm">
            <p className="font-label-md text-label-md text-on-surface-variant">
              Décochez les biens dont les photos ont déjà le logo (ajoutées juste avant cette mise à jour).
            </p>
            <ul className="max-h-64 divide-y divide-outline-variant/40 overflow-y-auto rounded-lg border border-outline-variant/60">
              {targets.map((target) => (
                <li key={target.id}>
                  <label className="flex cursor-pointer items-center gap-space-sm px-space-sm py-1.5 hover:bg-surface-container-low">
                    <input type="checkbox" checked={!skipped.has(target.id)} onChange={() => toggle(target.id)} className="h-4 w-4 accent-primary" />
                    <span className="font-label-md text-label-md font-semibold">{target.ref}</span>
                    <span className="min-w-0 flex-1 truncate text-on-surface-variant">{target.title}</span>
                    <span className="font-label-sm text-label-sm text-on-surface-variant">
                      {target.photos.length} photo{target.photos.length > 1 ? "s" : ""}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-space-sm">
              <span>
                <strong>{photoCount}</strong> photo{photoCount > 1 ? "s" : ""} dans <strong>{chosenTargets.length}</strong> bien
                {chosenTargets.length > 1 ? "s" : ""}.
              </span>
              <Button onClick={() => void start()} disabled={chosenTargets.length === 0}>
                <Icon name="branding_watermark" className="text-[18px]" />
                Ajouter le logo à toutes les photos
              </Button>
              <Button variant="ghost" onClick={() => setTargets(null)}>
                Annuler
              </Button>
            </div>
          </div>
        ))}

      {progress && (
        <div className="space-y-2">
          <div
            className="h-2 overflow-hidden rounded-full bg-surface-container-high"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
          </div>
          <p className="font-label-md text-label-md text-on-surface-variant">
            {progress.photosDone} / {progress.photosTotal} photos · bien {progress.listingsDone + 1} / {progress.listingsTotal} — {progress.current}
          </p>
          <Button variant="secondary" size="sm" onClick={() => (stopRequested.current = true)}>
            <Icon name="stop_circle" className="text-[18px]" /> Arrêter après ce lot
          </Button>
        </div>
      )}

      {report && (
        <div className="space-y-1">
          <p className="text-primary">
            Logo ajouté à {report.stamped} photo{report.stamped > 1 ? "s" : ""}.
            {report.stopped ? " Traitement arrêté : relancez la recherche pour continuer." : ""}
          </p>
          {report.failures.length > 0 && (
            <details className="text-error">
              <summary className="cursor-pointer">{report.failures.length} problème(s)</summary>
              <ul className="mt-1 list-disc pl-5 font-label-sm text-label-sm">
                {report.failures.map((failure) => (
                  <li key={failure}>{failure}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-error">
          {error}
        </p>
      )}
    </div>
  );
}
