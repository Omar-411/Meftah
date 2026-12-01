import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isStaff } from "@/domain/auth/session";
import { readSession } from "@/infrastructure/session";
import { AuthShell } from "@/components/public/auth-shell";
import { LoginForm, type DemoAccount } from "@/components/public/auth-forms";
import { isDemoMode } from "@/infrastructure/api-mode";
import { getDeps } from "@/infrastructure/container";

// Kept out of search engines: staff reach it from their own bookmark.
export const metadata: Metadata = { title: "Espace agence · New Bridge Real Estate", robots: { index: false, follow: false } };

const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  { label: "Administrateur", description: "Nadia · vue agence, agents, paramètres", email: "admin@darcrm.tn", password: "demo1234", icon: "admin_panel_settings" },
  { label: "Agent", description: "Sami · ses biens et ses prospects", email: "sami@darcrm.tn", password: "demo1234", icon: "badge" },
];

type SearchParams = Promise<{ next?: string }>;

/** Staff-only entrance: the public site needs no visitor account. */
export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const { next = "/crm" } = await searchParams;
  const session = await readSession();
  if (session) redirect(isStaff(session) ? "/crm" : "/");

  const agency = await getDeps().agency.get();

  return (
    <AuthShell
      title="Espace agence"
      subtitle="Connexion réservée à l’équipe de l’agence."
      panelTitle="Content de vous revoir."
      agencyName={agency.name}
      imageUrl={agency.heroImageUrl}
      points={[
        { icon: "home_work", title: "Vos biens", text: "Annonces, mandats et photos au même endroit." },
        { icon: "support_agent", title: "Vos prospects", text: "Demandes du site, visites et relances." },
        { icon: "handshake", title: "Vos ventes", text: "Suivi des affaires et des commissions." },
      ]}
    >
      <LoginForm next={next} demoAccounts={isDemoMode() ? DEMO_ACCOUNTS : []} />
    </AuthShell>
  );
}
