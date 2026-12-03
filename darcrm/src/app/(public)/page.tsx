import Link from "next/link";
import { getHome } from "@/application/public/listings";
import { getDeps } from "@/infrastructure/container";
import { whatsappLink } from "@/domain/shared/format";
import { HomeSearch } from "@/components/public/home-search";
import { ListingCard } from "@/components/public/listing-card";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

const STEPS: ReadonlyArray<{ title: string; text: string }> = [
  { title: "Vous cherchez", text: "Choisissez une zone sur la carte, ou décrivez votre recherche sur WhatsApp." },
  { title: "Un agent vous répond", text: "L’agent qui suit le bien vous recontacte et répond à vos questions." },
  { title: "Vous visitez", text: "Vous recevez un rappel par WhatsApp avant chaque visite." },
];

export default async function HomePage() {
  const home = await getHome(getDeps());
  const whatsappHref = whatsappLink(home.agency.whatsapp, "Bonjour, je cherche un bien :");

  return (
    <>
      <section className="relative isolate overflow-hidden bg-gradient-to-br from-primary via-[#0f2849] to-[#163b70]">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -left-40 -top-48 h-[520px] w-[520px] rounded-full bg-[#2457a6]/35 blur-[120px]" />
          <div className="absolute -bottom-56 right-[-8%] h-[560px] w-[560px] rounded-full bg-[#7ea5e0]/20 blur-[140px]" />
          <div className="absolute inset-0 opacity-[0.08] [background-image:radial-gradient(rgba(255,255,255,0.9)_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
        </div>
        <div className="mx-auto max-w-[1200px] px-space-md py-space-xl lg:px-gutter-desktop lg:py-[72px]">
          <HomeSearch counts={home.cities} whatsappHref={whatsappHref} />
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-space-md py-space-xl lg:px-gutter-desktop lg:pt-[72px]">
        <div className="mb-space-lg flex items-end justify-between gap-space-md">
          <div>
            <h2 className="font-display text-[26px] font-medium tracking-tight text-on-surface lg:text-[34px]">Dernières annonces</h2>
            <p className="mt-1 font-body-md text-body-md text-on-surface-variant">Publiées ces derniers jours par nos agents.</p>
          </div>
          <Link href="/annonces" className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-label-md text-label-md font-semibold text-primary-container hover:underline">
            Tout voir
            <Icon name="arrow_forward" className="text-[18px]" />
          </Link>
        </div>

        <div className="grid gap-space-lg sm:grid-cols-2 lg:grid-cols-3">
          {home.featured.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      </section>

      <section aria-labelledby="steps" className="mx-auto max-w-[1200px] px-space-md py-space-xl lg:px-gutter-desktop lg:py-[56px]">
        <h2 id="steps" className="font-display text-[26px] font-medium tracking-tight text-on-surface lg:text-[34px]">De la recherche à la visite</h2>
        <ol className="mt-space-lg grid gap-space-lg md:grid-cols-3 md:gap-0">
          {STEPS.map((step, index) => (
            <li key={step.title} className="md:border-l md:border-outline-variant md:px-8 md:first:border-l-0 md:first:pl-0">
              <span aria-hidden className="block font-display text-[44px] font-normal leading-[48px] text-[#2457a6]">{index + 1}</span>
              <h3 className="mt-3 font-headline-sm text-headline-sm text-on-surface">{step.title}</h3>
              <p className="mt-2 max-w-[34ch] font-body-lg text-body-lg text-on-surface-variant">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-[1200px] px-space-md pb-space-xl lg:px-gutter-desktop">
        <div className="flex flex-col items-start gap-space-md rounded-2xl border border-[#c7d7ee] bg-secondary-container p-space-lg md:flex-row md:items-center md:justify-between md:px-11 md:py-9">
          <div className="max-w-xl">
            <h2 className="font-display text-[22px] font-medium text-primary md:text-[28px]">Vous ne trouvez pas votre bien ?</h2>
            <p className="mt-1 font-body-md text-body-md text-on-surface-variant">
              Décrivez-nous ce que vous cherchez sur WhatsApp : un agent vous recontacte dès qu’un bien correspondant arrive.
            </p>
          </div>
          <ButtonLink href={whatsappHref} variant="whatsapp" size="lg">
            <Icon name="chat" className="text-[22px]" />
            Écrire sur WhatsApp
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
