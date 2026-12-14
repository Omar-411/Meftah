"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { openNotificationAction } from "@/app/actions/crm";
import { toast } from "@/lib/toast";

const REFRESH_MS = 30_000;
const COUNT_PREFIX = /^\(\d+\+?\) /;

interface Props {
  unread: number;
  /** The newest unread notification, to announce it when it arrives. */
  latest: { id: string; title: string; body: string; href: string } | null;
}

/**
 * Keeps the CRM current without a reload: re-renders the server components every 30 s while the tab is visible
 * and as soon as the user comes back to it. A notification that appears in between is announced with a toast that opens it,
 * and the unread count is shown in the browser tab title.
 */
export function LiveUpdates({ unread, latest }: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const lastSeen = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [router]);

  useEffect(() => {
    // The first render only records what is already there; later ones announce what is new.
    if (lastSeen.current !== undefined && latest && latest.id !== lastSeen.current) {
      toast.info(latest.title, [latest.body], () => startTransition(() => openNotificationAction(latest.id, latest.href)));
    }
    lastSeen.current = latest?.id ?? null;
  }, [latest]);

  useEffect(() => {
    const apply = () => {
      const base = document.title.replace(COUNT_PREFIX, "");
      const wanted = unread > 0 ? `(${unread > 99 ? "99+" : unread}) ${base}` : base;
      if (document.title !== wanted) document.title = wanted;
    };
    apply();
    // Next.js rewrites the title on navigation; put the count back each time.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => {
      observer.disconnect();
      document.title = document.title.replace(COUNT_PREFIX, "");
    };
  }, [unread]);

  return null;
}
