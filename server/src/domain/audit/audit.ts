import type { Role } from "../auth/session";

export type AuditCategory = "auth" | "listing" | "lead" | "appointment" | "deal" | "task" | "template" | "team" | "settings" | "profile" | "site";

export const AUDIT_CATEGORY_LABELS: Record<AuditCategory, string> = {
  auth: "Connexions",
  listing: "Biens",
  lead: "Prospects",
  appointment: "Rendez-vous",
  deal: "Ventes & locations",
  task: "Tâches",
  template: "Modèles de messages",
  team: "Équipe",
  settings: "Paramètres",
  profile: "Profils",
  site: "Site public",
};

export const AUDIT_CATEGORY_ICONS: Record<AuditCategory, string> = {
  auth: "login",
  listing: "home_work",
  lead: "groups",
  appointment: "calendar_month",
  deal: "handshake",
  task: "task_alt",
  template: "chat",
  team: "manage_accounts",
  settings: "settings",
  profile: "account_circle",
  site: "public",
};

/** Every recorded action: what the log says ("a modifié le bien") and where it is filed. */
export const AUDIT_ACTIONS = {
  "auth.login": { category: "auth", verb: "s'est connecté(e)" },
  "listing.create": { category: "listing", verb: "a créé le bien" },
  "listing.update": { category: "listing", verb: "a modifié le bien" },
  "listing.publish": { category: "listing", verb: "a publié le bien" },
  "listing.unpublish": { category: "listing", verb: "a dépublié le bien" },
  "listing.delete": { category: "listing", verb: "a supprimé le bien" },
  "lead.create": { category: "lead", verb: "a créé le prospect" },
  "lead.update": { category: "lead", verb: "a modifié le prospect" },
  "lead.activity": { category: "lead", verb: "a ajouté un échange avec" },
  "appointment.create": { category: "appointment", verb: "a planifié un rendez-vous" },
  "appointment.update": { category: "appointment", verb: "a modifié un rendez-vous" },
  "appointment.delete": { category: "appointment", verb: "a supprimé un rendez-vous" },
  "deal.create": { category: "deal", verb: "a enregistré une vente ou location" },
  "task.create": { category: "task", verb: "a créé la tâche" },
  "task.update": { category: "task", verb: "a mis à jour la tâche" },
  "template.save": { category: "template", verb: "a modifié le modèle de message" },
  "template.reset": { category: "template", verb: "a réinitialisé le modèle de message" },
  "team.create": { category: "team", verb: "a ajouté le membre" },
  "team.update": { category: "team", verb: "a modifié le membre" },
  "team.role": { category: "team", verb: "a changé le rôle de" },
  "team.active": { category: "team", verb: "a activé ou désactivé le compte de" },
  "team.password": { category: "team", verb: "a réinitialisé le mot de passe de" },
  "team.delete": { category: "team", verb: "a supprimé le membre" },
  "settings.agency": { category: "settings", verb: "a modifié les paramètres de l'agence" },
  "profile.update": { category: "profile", verb: "a modifié son profil" },
  "profile.password": { category: "profile", verb: "a changé son mot de passe" },
  "site.inquiry": { category: "site", verb: "a envoyé une demande pour le bien" },
} as const satisfies Record<string, { category: AuditCategory; verb: string }>;

export type AuditAction = keyof typeof AUDIT_ACTIONS;

export const isAuditAction = (value: string): value is AuditAction => Object.prototype.hasOwnProperty.call(AUDIT_ACTIONS, value);
export const auditCategoryOf = (action: AuditAction): AuditCategory => AUDIT_ACTIONS[action].category;

/** One line of the activity log. Written once by the server, never edited. */
export interface AuditEntry {
  readonly id: string;
  /** ISO timestamp of the action. */
  readonly at: string;
  readonly action: AuditAction;
  /** null for a site visitor. */
  readonly actorId: string | null;
  readonly actorName: string;
  readonly actorRole: Role | "visitor";
  readonly targetId: string | null;
  /** Human label of the record at the time (title, name, reference); kept so deleted records still read well. */
  readonly targetLabel: string | null;
  /** Listing reference, for the link to the listing page. */
  readonly targetRef: string | null;
}

export const AUDIT_PAGE_SIZE = 50;

export interface AuditQuery {
  readonly category?: AuditCategory;
  readonly actorId?: string;
  readonly page: number;
  readonly pageSize: number;
}

export interface AuditPage {
  readonly entries: readonly AuditEntry[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
  /** Everyone who appears in the log, for the "who" filter. */
  readonly actors: readonly { readonly id: string; readonly name: string }[];
}

/** Newest first, filtered and paged: the same rules for the server store and the front demo store. */
export function pageAuditEntries(all: readonly AuditEntry[], query: AuditQuery): AuditPage {
  const actors = new Map<string, string>();
  for (const entry of all) if (entry.actorId && !actors.has(entry.actorId)) actors.set(entry.actorId, entry.actorName);
  const matching = all
    .filter((entry) => !query.category || auditCategoryOf(entry.action) === query.category)
    .filter((entry) => !query.actorId || entry.actorId === query.actorId)
    .slice()
    .sort((a, b) => b.at.localeCompare(a.at));
  const pageSize = Math.max(1, query.pageSize);
  const lastPage = Math.max(1, Math.ceil(matching.length / pageSize));
  const page = Math.min(Math.max(1, query.page), lastPage);
  return {
    entries: matching.slice((page - 1) * pageSize, page * pageSize),
    total: matching.length,
    page,
    pageSize,
    actors: [...actors].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "fr")),
  };
}
