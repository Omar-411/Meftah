import type { Metadata } from "next";
import { cookies } from "next/headers";
import { logoutAction } from "@/app/actions/auth";
import { listNotifications } from "@/application/crm/admin";
import { getDeps } from "@/infrastructure/container";
import { CrmShell } from "@/components/crm/crm-shell";
import { SIDEBAR_COOKIE } from "@/components/crm/nav";
import { NotificationBell } from "@/components/crm/notification-bell";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { loadOrRedirect, requireStaffPage } from "./_lib/guard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "CRM · New Bridge", template: "%s · CRM New Bridge" } };

export default async function CrmLayout({ children }: { children: React.ReactNode }) {
  const session = await requireStaffPage();
  const deps = getDeps();
  const now = new Date();
  const [agency, agent, notifications, cookieStore] = await loadOrRedirect(() =>
    Promise.all([deps.agency.get(), deps.agents.findById(session.userId), listNotifications(deps, session, now), cookies()]),
  );

  return (
    <CrmShell
      shell={{ agencyName: agency.name, displayName: session.displayName, role: session.role, avatarUrl: agent?.avatarUrl ?? "" }}
      initialCollapsed={cookieStore.get(SIDEBAR_COOKIE)?.value === "collapsed"}
      actions={
        <>
          <NotificationBell notifications={notifications} now={now} />
          <form action={logoutAction}>
            <Button type="submit" variant="danger-ghost" size="sm" aria-label="Se déconnecter">
              <Icon name="logout" className="text-[20px]" />
              <span className="hidden sm:inline">Déconnexion</span>
            </Button>
          </form>
        </>
      }
    >
      {children}
    </CrmShell>
  );
}
