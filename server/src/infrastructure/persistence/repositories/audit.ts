import type { AuditLogRepository } from "../../../application/ports";
import { AUDIT_ACTIONS, type AuditCategory, type AuditEntry, type AuditPage, type AuditQuery } from "../../../domain/audit/audit";
import type { Collection, Database, Where } from "../database";

const actionsOf = (category: AuditCategory) =>
  Object.entries(AUDIT_ACTIONS)
    .filter(([, meta]) => meta.category === category)
    .map(([action]) => action);

/**
 * Same result as the domain's pageAuditEntries (used by the front's demo store), but filtered, sorted and paged by the
 * database: the log only grows, so it is never loaded whole.
 */
export class CollectionAuditLogRepository implements AuditLogRepository {
  private readonly entries: Collection<AuditEntry>;
  constructor(db: Database) {
    this.entries = db.collection<AuditEntry>("auditLog");
  }

  async record(entry: AuditEntry) {
    await this.entries.put(entry);
  }

  async page(query: AuditQuery): Promise<AuditPage> {
    const where: Where<AuditEntry> = {
      action: query.category ? { in: actionsOf(query.category) } : undefined,
      actorId: query.actorId || undefined,
    };
    const pageSize = Math.max(1, query.pageSize);
    const [total, actors] = await Promise.all([this.entries.count(where), this.actors()]);
    const lastPage = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(Math.max(1, query.page), lastPage);
    const entries = await this.entries.find({ where, sort: [["at", -1]], skip: (page - 1) * pageSize, limit: pageSize });
    return { entries, total, page, pageSize, actors };
  }

  /** Everyone who appears in the log, under the name of their latest entry (one small indexed read per person). */
  private async actors() {
    const ids = (await this.entries.distinct("actorId")).filter((id): id is string => typeof id === "string" && id !== "");
    const named = await Promise.all(
      ids.map(async (id) => {
        const [latest] = await this.entries.find({ where: { actorId: id }, sort: [["at", -1]], limit: 1 });
        return { id, name: latest?.actorName ?? "" };
      }),
    );
    return named.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  }

  /** Removes entries older than the cutoff; returns how many. Infrastructure only (retention job), not part of the port. */
  purgeBefore(cutoff: Date) {
    return this.entries.removeWhere({ at: { lt: cutoff.toISOString() } });
  }
}
