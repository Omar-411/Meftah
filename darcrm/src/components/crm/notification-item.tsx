import type { CrmNotification } from "@/domain/account/account";
import { formatRelativeFr } from "@/domain/shared/format";
import { openNotificationAction } from "@/app/actions/crm";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/icon";

export const NOTIFICATION_ICONS: Record<CrmNotification["kind"], string> = {
  new_lead: "mark_email_unread",
  reminder: "alarm",
  lead_assigned: "assignment_ind",
  alert_sent: "notifications_active",
  listing_match: "home_work",
};

/** A plain form, so it works without client JS: clicking marks the notification read and opens its page. */
export function NotificationItem({ notification, now, size = "md" }: { notification: CrmNotification; now: Date; size?: "md" | "lg" }) {
  return (
    <form action={openNotificationAction.bind(null, notification.id, notification.href)}>
      <button
        type="submit"
        className={cn(
          "flex w-full gap-space-sm text-left transition-colors hover:bg-surface-container-low",
          size === "lg" ? "px-space-lg py-space-md" : "px-space-md py-space-sm",
          !notification.read && "bg-primary-fixed/25",
        )}
      >
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
            notification.kind === "new_lead" ? "bg-secondary-fixed/60 text-secondary" : "bg-surface-container-high text-primary",
          )}
        >
          <Icon name={NOTIFICATION_ICONS[notification.kind]} className="text-[20px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate font-label-md text-label-md font-semibold text-on-surface">{notification.title}</span>
            {!notification.read && <span aria-label="Non lue" className="h-2 w-2 shrink-0 rounded-full bg-primary-container" />}
          </span>
          <span className={cn("block font-body-sm text-body-sm text-on-surface-variant", size === "md" && "truncate")}>{notification.body}</span>
          <span className="block font-label-sm text-label-sm text-outline">{formatRelativeFr(new Date(notification.at), now)}</span>
        </span>
      </button>
    </form>
  );
}
