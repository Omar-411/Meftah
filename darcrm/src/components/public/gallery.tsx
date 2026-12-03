"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ListingPhoto } from "@/domain/listing/listing";
import { cn } from "@/lib/cn";
import { sizedPhoto } from "@/lib/photo-url";
import { Icon } from "@/components/ui/icon";

export function Gallery({ photos, title }: { photos: readonly ListingPhoto[]; title: string }) {
  const [index, setIndex] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const current = photos[index];

  if (!current) {
    return (
      <div className="flex aspect-[16/10] items-center justify-center rounded-2xl bg-surface-container-high text-outline">
        <Icon name="image" className="text-[48px]" />
      </div>
    );
  }

  const step = (delta: number) => setIndex((value) => (value + delta + photos.length) % photos.length);
  const openAt = (photoIndex: number) => {
    setIndex(photoIndex);
    setFullscreen(true);
  };
  // Desktop: a mosaic (main photo + up to 4 more) instead of the single-photo carousel.
  const mosaic = photos.length > 1;
  const arrow = "absolute top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface-container-lowest/90 text-on-surface shadow-sm hover:bg-surface-container-lowest";

  return (
    <div>
      {mosaic && <Mosaic photos={photos} title={title} onOpen={openAt} />}

      <div className={cn("relative aspect-[16/10] overflow-hidden rounded-2xl bg-surface-container-high shadow-xl ring-1 ring-white/10 lg:aspect-[8/3]", mosaic && "lg:hidden")}>
        <button type="button" aria-label="Voir la photo en plein écran" onClick={() => setFullscreen(true)} className="absolute inset-0 cursor-zoom-in">
          <Image src={sizedPhoto(current.url, 1600)} alt={current.alt || title} fill priority sizes="(min-width: 1248px) 1200px, 100vw" className="object-cover" />
        </button>
        <button
          type="button"
          aria-label="Plein écran"
          title="Plein écran"
          onClick={() => setFullscreen(true)}
          className="absolute right-space-sm top-space-sm flex h-10 w-10 items-center justify-center rounded-full bg-surface-container-lowest/90 text-on-surface shadow-sm hover:bg-surface-container-lowest"
        >
          <Icon name="fullscreen" className="text-[22px]" />
        </button>
        {photos.length > 1 && (
          <>
            <button type="button" aria-label="Photo précédente" className={cn(arrow, "left-space-sm")} onClick={() => step(-1)}>
              <Icon name="chevron_left" className="text-[24px]" />
            </button>
            <button type="button" aria-label="Photo suivante" className={cn(arrow, "right-space-sm")} onClick={() => step(1)}>
              <Icon name="chevron_right" className="text-[24px]" />
            </button>
            <span className="absolute bottom-space-sm right-space-sm rounded-full bg-primary/80 px-2.5 py-0.5 font-label-sm text-label-sm text-on-primary">
              {index + 1} / {photos.length}
            </span>
          </>
        )}
      </div>

      {photos.length > 1 && (
        <ul className="mt-space-sm flex gap-space-sm overflow-x-auto pb-1 lg:hidden">
          {photos.map((photo, photoIndex) => (
            <li key={photo.id} className="shrink-0">
              <button
                type="button"
                aria-label={`Voir la photo ${photoIndex + 1}`}
                aria-current={photoIndex === index}
                onClick={() => setIndex(photoIndex)}
                className={cn("relative block h-16 w-24 overflow-hidden rounded-lg ring-2 transition", photoIndex === index ? "ring-primary-container" : "ring-transparent opacity-70 hover:opacity-100")}
              >
                <Image src={sizedPhoto(photo.url, 240)} alt="" fill sizes="96px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {fullscreen && <Lightbox photos={photos} title={title} index={index} onIndex={setIndex} onClose={() => setFullscreen(false)} />}
    </div>
  );
}

/** Where the photos after the main one go in the right half of the mosaic, by how many there are. */
const SIDE_TILES: Record<number, readonly string[]> = {
  1: ["col-span-2 row-span-2"],
  2: ["col-span-2", "col-span-2"],
  3: ["col-span-2", "", ""],
  4: ["", "", "", ""],
};

function Mosaic({ photos, title, onOpen }: { photos: readonly ListingPhoto[]; title: string; onOpen: (index: number) => void }) {
  const side = photos.slice(1, 5);
  const layout = SIDE_TILES[side.length] ?? SIDE_TILES[4]!;
  const hidden = photos.length - 1 - side.length;
  const tile = "group relative overflow-hidden bg-surface-container-high focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-white/80";
  const zoom = "object-cover transition duration-500 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100";

  return (
    <div className="relative hidden h-[480px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-2xl shadow-xl ring-1 ring-white/10 lg:grid">
      <button type="button" aria-label="Voir la photo 1 en plein écran" onClick={() => onOpen(0)} className={cn(tile, "col-span-2 row-span-2 cursor-zoom-in")}>
        <Image src={sizedPhoto(photos[0]!.url, 1400)} alt={photos[0]!.alt || title} fill priority sizes="600px" className={zoom} />
        <span className="pointer-events-none absolute inset-0 bg-black/0 transition group-hover:bg-black/10" />
      </button>
      {side.map((photo, sideIndex) => {
        const photoIndex = sideIndex + 1;
        const last = sideIndex === side.length - 1 && hidden > 0;
        return (
          <button
            key={photo.id}
            type="button"
            aria-label={last ? `Voir les ${photos.length} photos` : `Voir la photo ${photoIndex + 1} en plein écran`}
            onClick={() => onOpen(photoIndex)}
            className={cn(tile, "cursor-zoom-in", layout[sideIndex])}
          >
            <Image src={sizedPhoto(photo.url, 800)} alt={photo.alt || ""} fill sizes="300px" className={zoom} />
            <span className={cn("pointer-events-none absolute inset-0 transition", last ? "bg-primary/55 group-hover:bg-primary/65" : "bg-black/0 group-hover:bg-black/10")} />
            {last && (
              <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-white">
                <span className="text-[30px] font-semibold leading-none">+{hidden}</span>
                <span className="mt-1 font-label-md text-label-md">photos</span>
              </span>
            )}
          </button>
        );
      })}
      <button
        type="button"
        onClick={() => onOpen(0)}
        className="absolute bottom-space-md right-space-md inline-flex items-center gap-2 rounded-full bg-surface-container-lowest/95 px-4 py-2 font-label-md text-label-md font-semibold text-on-surface shadow-lg backdrop-blur transition hover:bg-surface-container-lowest"
      >
        <Icon name="photo_library" className="text-[18px]" />
        Voir les {photos.length} photos
      </button>
    </div>
  );
}

interface LightboxProps {
  photos: readonly ListingPhoto[];
  title: string;
  index: number;
  onIndex: (index: number) => void;
  onClose: () => void;
}

/** Whole photo (no cropping) over a dark backdrop. Keys: ← → to browse, Échap to close; swipe on touch screens. */
function Lightbox({ photos, title, index, onIndex, onClose }: LightboxProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<number | null>(null);
  const current = photos[index]!;
  const many = photos.length > 1;
  const step = (delta: number) => onIndex((index + delta + photos.length) % photos.length);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowLeft" && many) onIndex((index - 1 + photos.length) % photos.length);
      else if (event.key === "ArrowRight" && many) onIndex((index + 1) % photos.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, many, photos.length, onIndex, onClose]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, []);

  const control = "flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur hover:bg-white/20";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Photos : ${title}`}
      className="fixed inset-0 z-50 flex flex-col bg-black/95"
      onTouchStart={(event) => (touchStart.current = event.touches[0]?.clientX ?? null)}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        const end = event.changedTouches[0]?.clientX;
        touchStart.current = null;
        if (many && start !== null && end !== undefined && Math.abs(end - start) > 50) step(end < start ? 1 : -1);
      }}
    >
      <div className="flex items-center justify-between p-space-sm">
        <span className="px-2 font-label-md text-label-md text-white/80">{many ? `${index + 1} / ${photos.length}` : ""}</span>
        <button ref={closeRef} type="button" aria-label="Fermer" onClick={onClose} className={control}>
          <Icon name="close" className="text-[24px]" />
        </button>
      </div>

      <div className="relative min-h-0 flex-1" onClick={(event) => event.target === event.currentTarget && onClose()}>
        <Image src={sizedPhoto(current.url, 2400)} alt={current.alt || title} fill sizes="100vw" className="pointer-events-none select-none object-contain" />
        {many && (
          <>
            <button type="button" aria-label="Photo précédente" onClick={() => step(-1)} className={cn(control, "absolute left-space-sm top-1/2 -translate-y-1/2")}>
              <Icon name="chevron_left" className="text-[28px]" />
            </button>
            <button type="button" aria-label="Photo suivante" onClick={() => step(1)} className={cn(control, "absolute right-space-sm top-1/2 -translate-y-1/2")}>
              <Icon name="chevron_right" className="text-[28px]" />
            </button>
          </>
        )}
      </div>

      {many && (
        <ul className="flex justify-center gap-space-sm overflow-x-auto p-space-sm">
          {photos.map((photo, photoIndex) => (
            <li key={photo.id} className="shrink-0">
              <button
                type="button"
                aria-label={`Voir la photo ${photoIndex + 1}`}
                aria-current={photoIndex === index}
                onClick={() => onIndex(photoIndex)}
                className={cn("relative block h-14 w-20 overflow-hidden rounded-md ring-2 transition", photoIndex === index ? "ring-white" : "ring-transparent opacity-50 hover:opacity-100")}
              >
                <Image src={sizedPhoto(photo.url, 200)} alt="" fill sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>,
    document.body,
  );
}
