import Image from "next/image";
import Link from "next/link";
import { roomsLabel, PROPERTY_TYPE_LABELS, TRANSACTION_LABELS } from "@/domain/listing/catalog";
import { isNewListing } from "@/domain/listing/dates";
import type { PublicListing } from "@/domain/listing/listing";
import { Amount } from "@/components/ui/amount";
import { sizedPhoto } from "@/lib/photo-url";
import { Icon } from "@/components/ui/icon";

/** Spec chip: slate-grey surface with a blue icon. */
function Spec({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <li className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-label-sm text-label-sm font-medium text-slate-600">
      <Icon name={icon} className="text-[16px] text-primary-container" />
      {children}
    </li>
  );
}

export function ListingCard({ listing }: { listing: PublicListing }) {
  const cover = listing.photos[0];
  const isRent = listing.transaction === "rent";

  return (
    <article
      className={
        "group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)] " +
        "transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-[#a9c3ea] hover:shadow-[0_22px_44px_-20px_rgba(23,64,124,0.45)] motion-reduce:hover:translate-y-0"
      }
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-slate-100 to-slate-200">
        {cover ? (
          <Image
            src={sizedPhoto(cover.url, 800)}
            alt={cover.alt || listing.title}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05] motion-reduce:group-hover:scale-100"
          />
        ) : (
          <Icon name="photo_camera" className="absolute inset-0 m-auto h-fit w-fit text-[40px] text-slate-400" />
        )}
        {/* Navy wash at the bottom: keeps the location readable on any photo. */}
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-primary/80 via-primary/30 to-transparent" />

        <div className="absolute left-space-sm top-space-sm flex gap-1.5">
          <span
            className={
              "inline-flex items-center rounded-full px-2.5 py-1 font-label-sm text-label-sm font-semibold shadow-sm backdrop-blur " +
              (isRent ? "bg-white/90 text-primary-container" : "bg-primary/85 text-white")
            }
          >
            {TRANSACTION_LABELS[listing.transaction]}
          </span>
          {isNewListing(listing.publishedAt, new Date()) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#2457a6] px-2.5 py-1 font-label-sm text-label-sm font-semibold text-white shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-white/90" aria-hidden />
              Nouveau
            </span>
          )}
        </div>

        <div className="absolute inset-x-space-sm bottom-space-sm flex items-end justify-between gap-2 text-white">
          <p className="flex min-w-0 items-center gap-1 font-label-md text-label-md font-medium drop-shadow">
            <Icon name="location_on" className="text-[17px]" />
            <span className="truncate">{listing.locationLabel}</span>
          </p>
          {listing.photos.length > 1 && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/35 px-2 py-0.5 font-label-sm text-label-sm backdrop-blur-sm">
              <Icon name="photo_library" className="text-[14px]" />
              {listing.photos.length}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-space-md pt-3.5">
        <p className="flex items-baseline gap-1 text-primary-container">
          {listing.price === null ? (
            <span className="font-headline-sm text-headline-sm text-primary-container">Prix sur demande</span>
          ) : (
            <>
              <Amount value={listing.price} className="font-currency-display text-[21px] text-primary-container" />
              {isRent && <span className="font-label-sm text-label-sm font-normal text-slate-500">/ mois</span>}
            </>
          )}
        </p>

        <h3 className="mt-1 line-clamp-2 font-headline-sm text-headline-sm text-slate-800 transition-colors group-hover:text-primary">
          {/* The stretched link makes the whole card clickable. */}
          <Link href={`/annonces/${listing.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none after:focus-visible:rounded-2xl after:focus-visible:ring-2 after:focus-visible:ring-primary-container">
            {listing.title}
          </Link>
        </h3>

        <ul className="mt-space-md flex flex-wrap gap-1.5">
          <Spec icon="home_work">{PROPERTY_TYPE_LABELS[listing.propertyType]}</Spec>
          {listing.rooms > 0 && <Spec icon="bed">{roomsLabel(listing.rooms)}</Spec>}
          {listing.builtArea > 0 && <Spec icon="square_foot">{listing.builtArea} m²</Spec>}
        </ul>
      </div>

      <div className="flex items-center justify-between border-t border-slate-200/80 bg-gradient-to-r from-slate-50 to-[#eef3fb] px-space-md py-2.5 transition-colors group-hover:from-[#e8eff9] group-hover:to-[#dbe6f5]">
        <span className="font-label-sm text-label-sm font-medium uppercase tracking-wider text-slate-500">Réf. {listing.ref}</span>
        <span className="inline-flex items-center gap-1 font-label-md text-label-md font-semibold text-primary-container">
          Voir le bien
          <Icon name="arrow_forward" className="text-[18px] transition-transform duration-200 group-hover:translate-x-1 motion-reduce:group-hover:translate-x-0" />
        </span>
      </div>
    </article>
  );
}
