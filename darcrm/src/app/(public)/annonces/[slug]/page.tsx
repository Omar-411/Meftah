import type { Metadata } from "next";
import { cache, type ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getListingDetail } from "@/application/public/listings";
import { NotFoundError } from "@/application/errors";
import { findAmenity, PROPERTY_TYPE_LABELS, roomsLabel, TRANSACTION_LABELS } from "@/domain/listing/catalog";
import { pricePerSqm } from "@/domain/listing/listing";
import { formatAmount, formatLongDateFr, telLink, whatsappLink } from "@/domain/shared/format";
import { formatSinceFr, isNewListing } from "@/domain/listing/dates";
import { cityPhrase, findCity } from "@/domain/shared/locations";
import { getDeps } from "@/infrastructure/container";
import { Gallery } from "@/components/public/gallery";
import { InquiryForm } from "@/components/public/inquiry-form";
import { ListingCard } from "@/components/public/listing-card";
import { ListingSentence } from "@/components/public/listing-sentence";
import { PriceBridge } from "@/components/public/price-bridge";
import { Amount } from "@/components/ui/amount";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { sharePhoto } from "@/lib/photo-url";

type Params = Promise<{ slug: string }>;

/** One API call per request: the metadata and the page share it (React deduplicates by slug for this render). */
const fetchDetail = cache((slug: string) => getListingDetail(getDeps(), slug, null));

async function loadDetail(slug: string) {
  try {
    return await fetchDetail(slug);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  try {
    const { listing } = await fetchDetail(slug);
    const title = `${listing.title} · New Bridge Real Estate`;
    const description = (listing.description.trim() || listing.title).slice(0, 155);
    // Link previews (WhatsApp, Facebook…) show the first photo; relative URLs resolve against the site's metadataBase.
    const image = listing.photos[0] ? sharePhoto(listing.photos[0].url) : null;
    const images = image ? [{ url: image, width: 1200, height: 630, alt: listing.photos[0]!.alt || listing.title }] : undefined;
    return {
      title,
      description,
      alternates: { canonical: `/annonces/${slug}` },
      openGraph: { type: "website", siteName: "New Bridge Real Estate", locale: "fr_TN", url: `/annonces/${slug}`, title, description, images },
      twitter: { card: images ? "summary_large_image" : "summary", title, description, images: images?.map((entry) => entry.url) },
    };
  } catch {
    return { title: "Annonce introuvable · New Bridge Real Estate" };
  }
}

const pill = "inline-flex items-center rounded-full border px-3 py-1 font-label-sm text-label-sm";
const heroChip =
  "inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.07] px-3 py-1.5 font-body-sm text-body-sm text-inverse-primary backdrop-blur-sm";

/** One titled block of the listing body: a card with an icon + heading row, so each part reads as its own box. */
function DetailSection({ id, icon, title, children }: { id: string; icon: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="card overflow-hidden">
      <header className="flex items-center gap-space-sm border-b border-outline-variant/40 bg-surface-container-low/60 px-space-lg py-space-md">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-primary-container shadow-sm">
          <Icon name={icon} className="text-[20px]" />
        </span>
        <h2 id={id} className="font-display text-[22px] font-medium text-on-surface md:text-[24px]">{title}</h2>
      </header>
      <div className="p-space-lg">{children}</div>
    </section>
  );
}

export default async function ListingDetailPage({ params }: { params: Params }) {
  const { slug } = await params;
  const { listing, agent, similar, priceLadder } = await loadDetail(slug);

  const now = new Date();
  const perSqm = pricePerSqm(listing);
  const rentSuffix = listing.transaction === "rent" ? " / mois" : "";
  const interest = `Bonjour, je suis intéressé(e) par ${listing.ref} — ${listing.title}`;
  const city = findCity(listing.cityId);

  /** The figures a visitor compares first, shown big under the summary sentence. */
  const keyFigures: ReadonlyArray<{ icon: string; label: string; value: string }> = [
    ...(listing.builtArea > 0 ? [{ icon: "square_foot", label: "Surface", value: `${listing.builtArea} m²` }] : []),
    ...(listing.rooms > 0 ? [{ icon: "meeting_room", label: "Pièces", value: roomsLabel(listing.rooms) }] : []),
    ...(listing.transaction === "rent" ? [{ icon: "chair", label: "Ameublement", value: listing.furnished ? "Meublé" : "Non meublé" }] : []),
    ...(listing.bathrooms > 0 ? [{ icon: "bathtub", label: "Salles de bain", value: String(listing.bathrooms) }] : []),
    ...(listing.terraceArea > 0 ? [{ icon: "deck", label: "Terrasse", value: `${listing.terraceArea} m²` }] : []),
  ];

  const facts: ReadonlyArray<{ icon: string; label: string; value: string }> = [
    { icon: "sell", label: "Transaction", value: TRANSACTION_LABELS[listing.transaction] },
    { icon: "home_work", label: "Type de bien", value: PROPERTY_TYPE_LABELS[listing.propertyType] },
    { icon: "location_on", label: "Emplacement", value: listing.locationLabel },
    ...(listing.builtArea > 0 ? [{ icon: "square_foot", label: "Surface couverte", value: `${listing.builtArea} m²` }] : []),
    ...(listing.terraceArea > 0 ? [{ icon: "deck", label: "Terrasse", value: `${listing.terraceArea} m²` }] : []),
    ...(listing.rooms > 0 ? [{ icon: "meeting_room", label: "Pièces", value: roomsLabel(listing.rooms) }] : []),
    ...(listing.transaction === "rent" ? [{ icon: "chair", label: "Ameublement", value: listing.furnished ? "Meublé" : "Non meublé" }] : []),
    ...(listing.bathrooms > 0 ? [{ icon: "bathtub", label: "Salles de bain", value: String(listing.bathrooms) }] : []),
    ...(listing.floorDescription ? [{ icon: "stairs", label: "Étage", value: listing.floorDescription }] : []),
    ...(listing.titleDeed ? [{ icon: "description", label: "Titre de propriété", value: listing.titleDeed }] : []),
    ...(listing.condoFees > 0 ? [{ icon: "payments", label: "Charges", value: `${formatAmount(listing.condoFees)} TND / mois` }] : []),
    ...(perSqm !== null ? [{ icon: "calculate", label: "Prix au m²", value: `${formatAmount(perSqm)} TND` }] : []),
    { icon: "tag", label: "Référence", value: listing.ref },
  ];

  return (
    <>
      <section className="bg-gradient-to-br from-primary to-[#14305a] pb-[132px] pt-space-md text-on-primary">
        <div className="mx-auto max-w-[1200px] px-space-md lg:px-gutter-desktop">
          <nav
            aria-label="Fil d'Ariane"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 font-body-sm text-body-sm text-inverse-primary/80"
          >
            <Link href="/annonces" className="hover:text-on-primary">Annonces</Link>
            <Icon name="chevron_right" className="text-[16px]" />
            <Link href={`/annonces?ville=${listing.cityId}`} className="hover:text-on-primary">{listing.cityLabel}</Link>
            <Icon name="chevron_right" className="text-[16px]" />
            <span className="font-semibold text-on-primary">{listing.ref}</span>
          </nav>

          <div className="mt-space-lg flex flex-col gap-space-lg lg:flex-row lg:items-end lg:justify-between">
            <header>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`${pill} border-white bg-white font-semibold text-primary`}>{TRANSACTION_LABELS[listing.transaction]}</span>
                <span className={`${pill} border-white/25 bg-white/10 font-medium text-inverse-primary`}>Réf. {listing.ref}</span>
                {isNewListing(listing.publishedAt, now) && (
                  <span className={`${pill} border-[#9bb8e0] bg-secondary-container font-semibold text-on-secondary-container`}>Nouveau</span>
                )}
              </div>
              <h1 className="mt-space-md max-w-[760px] font-display text-[34px] font-medium leading-[1.1] tracking-tight md:text-[52px]">{listing.title}</h1>
              <div className="mt-space-md flex flex-wrap items-center gap-2">
                <span className={heroChip}>
                  <Icon name="location_on" className="text-[18px]" />
                  {listing.locationLabel}
                </span>
                <span className={heroChip} title={formatLongDateFr(new Date(listing.publishedAt))}>
                  <Icon name="schedule" className="text-[17px]" />
                  Publié {formatSinceFr(listing.publishedAt, now)}
                </span>
              </div>
            </header>

            <div className="shrink-0 rounded-2xl border border-white/20 bg-white/[0.08] px-space-lg py-space-md shadow-lg backdrop-blur-sm lg:min-w-[260px] lg:text-right">
              <p className="font-label-sm text-label-sm uppercase tracking-wider text-inverse-primary/70">
                {listing.transaction === "rent" ? "Loyer" : "Prix"}
              </p>
              {listing.price === null ? (
                <p className="mt-1 font-headline-md text-headline-md">Prix sur demande</p>
              ) : (
                <p className="mt-1 whitespace-nowrap">
                  <span className="text-[36px] font-bold leading-none tracking-tight md:text-[44px]">{formatAmount(listing.price)}</span>
                  <span className="ml-2 font-headline-sm text-headline-sm text-inverse-primary/80">TND{rentSuffix}</span>
                </p>
              )}
              {perSqm !== null && (
                <p className="mt-2 border-t border-white/15 pt-2 font-body-sm text-body-sm text-inverse-primary/75">{formatAmount(perSqm)} TND / m²</p>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto -mt-[96px] max-w-[1200px] px-space-md lg:px-gutter-desktop">
        <Gallery photos={listing.photos} title={listing.title} />
      </div>

      <div className="mx-auto max-w-[1200px] px-space-md py-space-xl lg:px-gutter-desktop lg:pt-[56px]">
        <div className="grid gap-space-xl lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
          <div className="flex min-w-0 flex-col gap-space-lg">
            <div className="card overflow-hidden">
              <div className="px-space-lg pb-space-md pt-space-lg">
                <ListingSentence listing={listing} />
              </div>
              {keyFigures.length > 0 && (
                <ul aria-label="Chiffres clés" className="grid grid-cols-2 border-t border-outline-variant/40 bg-surface-container-low/50 sm:grid-cols-3 md:flex md:divide-x md:divide-outline-variant/40">
                  {keyFigures.map((figure) => (
                    <li key={figure.label} className="flex items-center gap-space-sm px-space-lg py-space-md md:flex-1">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-container-lowest text-primary-container shadow-sm ring-1 ring-outline-variant/40">
                        <Icon name={figure.icon} className="text-[22px]" />
                      </span>
                      <div className="min-w-0">
                        <p className="whitespace-nowrap text-[20px] font-semibold leading-tight text-on-surface">{figure.value}</p>
                        <p className="font-label-sm text-label-sm text-on-surface-variant">{figure.label}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <DetailSection id="description" icon="description" title="Description">
              <p className="max-w-[68ch] whitespace-pre-line font-body-lg text-body-lg leading-relaxed text-on-surface-variant">{listing.description}</p>
            </DetailSection>

            {listing.amenityIds.length > 0 && (
              <DetailSection id="amenities" icon="checklist" title="Équipements">
                <ul className="grid gap-x-space-lg gap-y-space-sm sm:grid-cols-2 md:grid-cols-3">
                  {listing.amenityIds.map((id) => {
                    const amenity = findAmenity(id);
                    return amenity ? (
                      <li key={id} className="flex items-center gap-space-sm font-body-md text-body-md text-on-surface">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary-container/60 text-primary-container">
                          <Icon name={amenity.icon} className="text-[19px]" />
                        </span>
                        {amenity.label}
                      </li>
                    ) : null;
                  })}
                </ul>
              </DetailSection>
            )}

            <DetailSection id="facts" icon="info" title="Caractéristiques">
              <dl className="grid gap-x-space-xl sm:grid-cols-2">
                {facts.map((fact) => (
                  <div key={fact.label} className="flex items-center justify-between gap-space-md border-b border-outline-variant/40 py-3">
                    <dt className="flex items-center gap-2 font-body-md text-body-md text-on-surface-variant">
                      <Icon name={fact.icon} className="text-[18px] text-outline" />
                      {fact.label}
                    </dt>
                    <dd className="text-right font-label-md text-label-md font-semibold text-on-surface">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            </DetailSection>
          </div>

          <aside className="lg:sticky lg:top-[88px] lg:self-start">
            <div className="overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest shadow-lg">
              <p className="border-b border-outline-variant/40 bg-surface-container-low/60 px-space-lg py-space-sm font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">
                Votre contact pour ce bien
              </p>
              <div className="p-space-lg">
              <div className="flex items-center gap-space-sm rounded-xl border border-outline-variant/50 bg-surface-container-low/40 p-space-sm">
                <Avatar name={agent.fullName} url={agent.avatarUrl} size={44} />
                <div className="min-w-0">
                  <p className="truncate font-headline-sm text-headline-sm text-on-surface">{agent.fullName}</p>
                  <p className="truncate font-body-sm text-body-sm text-on-surface-variant">{agent.jobTitle}</p>
                </div>
              </div>

              <div className="mt-space-md grid grid-cols-2 gap-space-sm">
                <ButtonLink href={telLink(agent.phone)} variant="secondary">
                  <Icon name="call" className="text-[18px]" />
                  Appeler
                </ButtonLink>
                <ButtonLink href={whatsappLink(agent.whatsapp, interest)} variant="whatsapp">
                  <Icon name="chat" className="text-[18px]" />
                  WhatsApp
                </ButtonLink>
              </div>

              <div className="mt-space-lg border-t border-outline-variant/40 pt-space-lg">
                <h2 className="mb-space-md flex items-center gap-2 font-headline-sm text-headline-sm text-on-surface">
                  <Icon name="phone_callback" className="text-[20px] text-primary-container" />
                  Être rappelé
                </h2>
                <InquiryForm slug={listing.slug} listingRef={listing.ref} />
              </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {priceLadder && city ? (
        <PriceBridge ladder={priceLadder} place={cityPhrase(city)} propertyType={listing.propertyType} transaction={listing.transaction} />
      ) : (
        similar.length > 0 && (
          <section aria-labelledby="similar" className="mx-auto max-w-[1200px] px-space-md pb-space-xl lg:px-gutter-desktop">
            <h2 id="similar" className="font-display text-[24px] font-medium text-on-surface md:text-[28px]">Biens similaires</h2>
            <div className="mt-space-md grid gap-space-lg sm:grid-cols-2 lg:grid-cols-3">
              {similar.map((item) => (
                <ListingCard key={item.id} listing={item} />
              ))}
            </div>
          </section>
        )
      )}

      {/* Phones: the price and the two ways to reach the agent stay at hand while scrolling; it stops above the footer.
          mt-space-xl cancels the price bridge's negative bottom margin so the bar never covers it. */}
      <div className="sticky bottom-0 z-20 mt-space-xl border-t border-outline-variant/40 bg-surface-container-lowest/95 px-space-md py-space-sm backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-space-sm">
          <div className="min-w-0 flex-1">
            {listing.price === null ? (
              <p className="font-label-md text-label-md font-semibold text-on-surface">Prix sur demande</p>
            ) : (
              <p className="truncate text-primary">
                <Amount value={listing.price} className="text-[18px] leading-none" />
                <span className="font-label-sm text-label-sm text-on-surface-variant">{rentSuffix}</span>
              </p>
            )}
            <p className="truncate font-label-sm text-label-sm text-on-surface-variant">{agent.fullName}</p>
          </div>
          <ButtonLink href={telLink(agent.phone)} variant="secondary" aria-label={`Appeler ${agent.fullName}`}>
            <Icon name="call" className="text-[20px]" />
            <span className="hidden min-[400px]:inline">Appeler</span>
          </ButtonLink>
          <ButtonLink href={whatsappLink(agent.whatsapp, interest)} variant="whatsapp">
            <Icon name="chat" className="text-[20px]" />
            WhatsApp
          </ButtonLink>
        </div>
      </div>
    </>
  );
}
