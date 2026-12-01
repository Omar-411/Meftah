import { newId } from "../shared/id";
import type { CrmNotification } from "./account";

export interface SiteRequestNotice {
  readonly leadId: string;
  readonly leadName: string;
  readonly listingRef: string;
  readonly listingTitle: string;
  /** The listing's agent, who handles the request. */
  readonly agentId: string;
  readonly agentName: string;
  /** Every admin; they are told too, unless they are the agent. */
  readonly adminIds: readonly string[];
  readonly at: string;
}

/** A visitor wrote from a listing page: the listing's agent and the admins each get a notification. */
export function siteRequestNotifications(notice: SiteRequestNotice): CrmNotification[] {
  const property = `${notice.listingRef} · ${notice.listingTitle}`;
  const base = { kind: "new_lead" as const, title: `Nouvelle demande : ${notice.leadName}`, href: `/crm/demandes?onglet=toutes#${notice.leadId}`, at: notice.at, read: false };
  const admins = [...new Set(notice.adminIds)].filter((id) => id !== notice.agentId);
  return [
    { ...base, id: newId("ntf"), userId: notice.agentId, body: property },
    ...admins.map((userId) => ({ ...base, id: newId("ntf"), userId, body: `${property} · pour ${notice.agentName}` })),
  ];
}
