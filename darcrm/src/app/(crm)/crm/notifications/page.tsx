import type { Metadata } from "next";
import Link from "next/link";
import { listNotifications } from "@/application/crm/admin";
import { markNotificationsReadAction } from "@/app/actions/crm";
import type { CrmNotification } from "@/domain/account/account";
import { addDays, formatLongDateFr, isSameDay } from "@/domain/shared/format";
import { getDeps } from "@/infrastructure/container";
import { NotificationItem } from "@/components/crm/notification-item";
import { PageHeader } from "@/components/crm/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { loadOrRedirect, requireStaffPage } from "../_lib/guard";

export const metadata: Metadata = { title: "Notifications" };

const HISTORY_SIZE = 200;

function dayLabel(date: Date, now: Date): string {
  if (isSameDay(date, now)) return "Aujourd'hui";
  if (isSameDay(date, addDays(now, -1))) return "Hier";
  return formatLongDateFr(date);
}

/** Consecutive notifications of the same day, newest day first (the list is already sorted). */
function byDay(notifications: readonly CrmNotification[], now: Date) {
  const groups: { label: string; items: CrmNotification[] }[] = [];
  for (const notification of notifications) {
    const label = dayLabel(new Date(notification.at), now);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(notification);
    else groups.push({ label, items: [notification] });
  }
  return groups;
}

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ filtre?: string }> }) {
  const session = await requireStaffPage("/crm/notifications");
  const { filtre } = await searchParams;
  const onlyUnread = filtre === "non-lues";
  const now = new Date();
  const all = await loadOrRedirect(() => listNotifications(getDeps(), session, now, HISTORY_SIZE));
  const unread = all.filter((notification) => !notification.read).length;
  const shown = onlyUnread ? all.filter((notification) => !notification.read) : all;

  const tab = (active: boolean, href: string, label: string) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "rounded-lg px-space-md py-1.5 font-label-md text-label-md transition-colors",
        active ? "bg-surface-container-lowest font-semibold text-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface",
      )}
    >
      {label}
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle="Nouvelles demandes du site, rappels et attributions. Cliquez sur une notification pour l'ouvrir."
        actions={
          unread > 0 && (
            <form action={markNotificationsReadAction}>
              <Button type="submit" variant="secondary">
                Tout marquer comme lu
              </Button>
            </form>
          )
        }
      />

      <nav aria-label="Filtre" className="mb-space-md inline-flex items-center gap-1 rounded-xl bg-surface-container-low p-1">
        {tab(!onlyUnread, "/crm/notifications", `Toutes (${all.length})`)}
        {tab(onlyUnread, "/crm/notifications?filtre=non-lues", `Non lues (${unread})`)}
      </nav>

      {shown.length === 0 ? (
        <EmptyState
          icon="notifications_off"
          title={onlyUnread ? "Tout est lu" : "Aucune notification"}
          description={onlyUnread ? "Vous êtes à jour." : "Les nouvelles demandes du site et vos rappels apparaîtront ici."}
        />
      ) : (
        <div className="max-w-3xl space-y-space-lg">
          {byDay(shown, now).map((group) => (
            <section key={group.label}>
              <h2 className="mb-space-sm font-label-md text-label-md font-semibold uppercase tracking-wide text-on-surface-variant">{group.label}</h2>
              <ul className="card divide-y divide-outline-variant/30 overflow-hidden">
                {group.items.map((notification) => (
                  <li key={notification.id}>
                    <NotificationItem notification={notification} now={now} size="lg" />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
