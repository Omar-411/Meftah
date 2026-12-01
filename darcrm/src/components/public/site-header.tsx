import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { isStaff, type Session } from "@/domain/auth/session";
import { whatsappLink } from "@/domain/shared/format";
import { BrandMark } from "@/components/ui/brand-mark";
import { ButtonLink, Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

const NAV = [
  { href: "/annonces?type=sale", label: "Acheter" },
  { href: "/annonces?type=rent", label: "Louer" },
  { href: "/annonces", label: "Tous les biens" },
] as const;

interface SiteHeaderProps {
  agencyName: string;
  agencyWhatsapp: string;
  session: Session | null;
}

/** Visitors browse without an account; only staff ever sign in, and they get a shortcut back to the CRM. */
export function SiteHeader({ agencyName, agencyWhatsapp, session }: SiteHeaderProps) {
  const staff = session !== null && isStaff(session);

  return (
    <header className="sticky top-0 z-30 border-b border-outline-variant/40 bg-surface-container-lowest/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-space-md px-space-md lg:px-gutter-desktop">
        <Link href="/" className="flex items-center gap-2.5">
          <BrandMark name={agencyName} />
          <span className="font-display text-[18px] font-semibold tracking-tight text-primary">{agencyName}</span>
        </Link>

        <nav aria-label="Navigation principale" className="hidden items-center gap-1 rounded-xl border border-outline-variant/70 bg-surface-container-low/70 p-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg border border-transparent px-3.5 py-1.5 font-label-md text-label-md font-medium text-on-surface-variant transition-colors hover:border-outline-variant/70 hover:bg-surface-container-lowest hover:text-primary hover:shadow-sm"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-space-sm">
          {staff ? (
            <>
              <ButtonLink href="/crm" variant="secondary" size="sm" aria-label="Espace CRM">
                <Icon name="dashboard" className="text-[18px]" />
                <span className="hidden sm:inline">Espace CRM</span>
              </ButtonLink>
              <ButtonLink href="/crm/profil" variant="secondary" size="sm" className="w-9 px-0" aria-label="Mon profil">
                <Icon name="account_circle" className="text-[20px]" />
              </ButtonLink>
              <form action={logoutAction}>
                <Button type="submit" variant="danger-ghost" size="sm" className="w-9 border-error/25 px-0" aria-label="Se déconnecter">
                  <Icon name="logout" className="text-[18px]" />
                </Button>
              </form>
            </>
          ) : (
            <ButtonLink href={whatsappLink(agencyWhatsapp)} variant="whatsapp" size="sm" aria-label="Nous contacter sur WhatsApp">
              <Icon name="chat" className="text-[18px]" />
              <span className="hidden sm:inline">Nous contacter</span>
            </ButtonLink>
          )}
        </div>
      </div>
    </header>
  );
}
