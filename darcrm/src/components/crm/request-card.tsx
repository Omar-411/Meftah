import Link from "next/link";
import type { SiteRequest } from "@/application/crm/requests";
import { setRequestStateAction } from "@/app/actions/crm";
import { formatLongDateFr, formatRelativeFr, formatTimeFr, telLink, whatsappLink } from "@/domain/shared/format";
import { cn } from "@/lib/cn";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { ListingThumb } from "./listing-thumb";

interface Props {
  request: SiteRequest;
  now: Date;
  showAgent: boolean;
}

export function RequestCard({ request, now, showAgent }: Props) {
  const { lead, listing, agentName } = request;
  const fresh = lead.stage === "new";
  const archived = lead.stage === "lost";
  const firstName = lead.fullName.trim().split(/\s+/)[0] ?? lead.fullName;
  const reply = `Bonjour ${firstName}, je vous contacte suite à votre demande${listing ? ` sur le bien ${listing.ref} (${listing.title})` : ""}.`;
  const received = new Date(lead.createdAt);

  return (
    <article id={lead.id} className={cn("card scroll-mt-24 p-space-md sm:p-space-lg", fresh && "border-l-4 border-l-primary-container", archived && "opacity-75")}>
      <header className="flex flex-wrap items-start justify-between gap-space-sm">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-headline-sm text-headline-sm text-on-surface">{lead.fullName}</h2>
            {fresh ? <Badge tone="highlight">Nouvelle</Badge> : archived ? <Badge tone="neutral">Archivée</Badge> : <Badge tone="success">Traitée</Badge>}
          </div>
          <p className="font-label-sm text-label-sm text-on-surface-variant" title={`${formatLongDateFr(received)} à ${formatTimeFr(received)}`}>
            Reçue {formatRelativeFr(received, now)}
            {showAgent && <> · pour {agentName}</>}
          </p>
        </div>
        <Link href={`/crm/prospects/${lead.id}`} className="inline-flex items-center gap-1 font-label-md text-label-md font-semibold text-primary hover:underline">
          Fiche du prospect
          <Icon name="arrow_forward" className="text-[18px]" />
        </Link>
      </header>

      {lead.message && (
        <blockquote className="mt-space-md whitespace-pre-line rounded-xl bg-surface-container-low px-space-md py-space-sm font-body-md text-body-md text-on-surface">
          {lead.message}
        </blockquote>
      )}

      {listing && (
        <Link href={`/crm/biens/${listing.ref}/modifier`} className="mt-space-md flex items-center gap-space-sm rounded-xl p-1 transition-colors hover:bg-surface-container-low">
          <ListingThumb url={listing.photoUrl} alt={listing.photoAlt} />
          <span className="min-w-0">
            <span className="block truncate font-label-md text-label-md font-semibold text-on-surface">{listing.title}</span>
            <span className="block truncate font-body-sm text-body-sm text-on-surface-variant">
              {listing.ref} · {listing.district ? `${listing.district}, ` : ""}
              {listing.cityLabel}
            </span>
          </span>
        </Link>
      )}

      <footer className="mt-space-md flex flex-wrap items-center gap-space-sm border-t border-outline-variant/30 pt-space-md">
        {lead.phone && (
          <>
            <ButtonLink href={telLink(lead.phone)} variant="secondary" size="sm">
              <Icon name="call" className="text-[18px]" />
              {lead.phone}
            </ButtonLink>
            <ButtonLink href={whatsappLink(lead.phone, reply)} variant="whatsapp" size="sm">
              <Icon name="chat" className="text-[18px]" />
              WhatsApp
            </ButtonLink>
          </>
        )}
        {lead.email && (
          <ButtonLink href={`mailto:${lead.email}`} variant="ghost" size="sm">
            <Icon name="mail" className="text-[18px]" />
            <span className="max-w-[180px] truncate">{lead.email}</span>
          </ButtonLink>
        )}

        <div className="ml-auto flex flex-wrap items-center gap-space-sm">
          {fresh ? (
            <>
              <ActionForm action={setRequestStateAction.bind(null, lead.id, "archived")}>
                <Button type="submit" variant="ghost" size="sm">
                  <Icon name="archive" className="text-[18px]" />
                  Archiver
                </Button>
              </ActionForm>
              <ActionForm action={setRequestStateAction.bind(null, lead.id, "handled")}>
                <Button type="submit" size="sm">
                  <Icon name="check" className="text-[18px]" />
                  Marquer traitée
                </Button>
              </ActionForm>
            </>
          ) : (
            <ActionForm action={setRequestStateAction.bind(null, lead.id, "todo")}>
              <Button type="submit" variant="ghost" size="sm">
                <Icon name="undo" className="text-[18px]" />
                Remettre à traiter
              </Button>
            </ActionForm>
          )}
        </div>
      </footer>
    </article>
  );
}
