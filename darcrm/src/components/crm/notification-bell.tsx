import Link from "next/link";
import type { CrmNotification } from "@/domain/account/account";
import { markNotificationsReadAction } from "@/app/actions/crm";
import { Icon } from "@/components/ui/icon";
import { NotificationItem } from "./notification-item";

interface Props {
  /** The latest few, newest first. */
  notifications: readonly CrmNotification[];
  /** Across all notifications, not only the ones shown. */
  unread: number;
  now: Date;
}

/** A native <details> dropdown: works without client JS and needs no focus-trap code. */
export function NotificationBell({ notifications, unread, now }: Props) {
  return (
    <details className="group relative">
      <summary
        aria-label={unread > 0 ? `${unread} notifications non lues` : "Notifications"}
        className="relative flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface [&::-webkit-details-marker]:hidden"
      >
        <Icon name="notifications" className={unread > 0 ? "text-[24px] text-on-surface [font-variation-settings:'FILL'_1]" : "text-[24px]"} />
        {unread > 0 && (
          <span className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-on-error ring-2 ring-surface-container-lowest">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </summary>

      <div className="absolute right-0 z-40 mt-2 w-[min(92vw,400px)] overflow-hidden rounded-2xl border border-outline-variant/30 bg-surface-container-lowest shadow-xl">
        <div className="flex items-center justify-between border-b border-outline-variant/40 px-space-md py-space-sm">
          <p className="font-headline-sm text-headline-sm text-on-surface">
            Notifications {unread > 0 && <span className="font-label-md text-label-md text-on-surface-variant">· {unread} non lue{unread > 1 ? "s" : ""}</span>}
          </p>
          {unread > 0 && (
            <form action={markNotificationsReadAction}>
              <button type="submit" className="font-label-md text-label-md text-primary hover:underline">Tout marquer comme lu</button>
            </form>
          )}
        </div>
        {notifications.length === 0 ? (
          <p className="px-space-md py-space-lg text-center font-body-md text-body-md text-on-surface-variant">Rien de nouveau pour le moment.</p>
        ) : (
          <ul className="max-h-96 divide-y divide-outline-variant/30 overflow-y-auto">
            {notifications.map((notification) => (
              <li key={notification.id}>
                <NotificationItem notification={notification} now={now} />
              </li>
            ))}
          </ul>
        )}
        <Link
          href="/crm/notifications"
          className="flex items-center justify-center gap-1 border-t border-outline-variant/40 px-space-md py-2.5 font-label-md text-label-md font-semibold text-primary hover:bg-surface-container-low"
        >
          Voir toutes les notifications
          <Icon name="arrow_forward" className="text-[18px]" />
        </Link>
      </div>
    </details>
  );
}
