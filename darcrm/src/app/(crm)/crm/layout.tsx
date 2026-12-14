import type { Metadata } from "next";
import { cookies } from "next/headers";
import { logoutAction } from "@/app/actions/auth";
import { listNotifications } from "@/application/crm/admin";
import { countRequestsToHandle } from "@/application/crm/requests";
import { getDeps } from "@/infrastructure/container";
import { CrmShell } from "@/components/crm/crm-shell";
import { SIDEBAR_COOKIE } from "@/components/crm/nav";
import { LiveUpdates } from "@/components/crm/live-updates";
import { NotificationBell } from "@/components/crm/notification-bell";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { loadOrRedirect, requireStaffPage } from "./_lib/guard";

export const dynamic = "force-dynamic";

/** Enough history for an honest unread count; the bell itself lists the latest few. */
const NOTIFICATION_WINDOW = 200;
const BELL_SIZE = 12;

export const metadata: Metadata = { title: { default: "CRM · New Bridge", template: "%s · CRM New Bridge" } };

export default async function CrmLayout({ children }: { children: React.ReactNode }) {
  const session = await requireStaffPage();
  const deps = getDeps();
  const now = new Date();
  const [agency, agent, notifications, requestsToHandle, cookieStore] = await loadOrRedirect(() =>
    Promise.all([
      deps.agency.get(),
      deps.agents.findById(session.userId),
      listNotifications(deps, session, now, NOTIFICATION_WINDOW),
      countRequestsToHandle(deps, session),
      cookies(),
    ]),
  );
  const unread = notifications.filter((notification) => !notification.read);
  const latest = unread[0];

  return (
    <CrmShell
      shell={{ agencyName: agency.name, displayName: session.displayName, role: session.role, avatarUrl: agent?.avatarUrl ?? "", requestsToHandle }}
      initialCollapsed={cookieStore.get(SIDEBAR_COOKIE)?.value === "collapsed"}
      actions={
        <>
          <LiveUpdates unread={unread.length} latest={latest ? { id: latest.id, title: latest.title, body: latest.body, href: latest.href } : null} />
          <NotificationBell notifications={notifications.slice(0, BELL_SIZE)} unread={unread.length} now={now} />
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
