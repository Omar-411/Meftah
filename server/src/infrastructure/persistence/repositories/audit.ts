import type { AuditLogRepository } from "../../../application/ports";
import { pageAuditEntries, type AuditEntry, type AuditQuery } from "../../../domain/audit/audit";
import type { Collection, Database } from "../database";

export class CollectionAuditLogRepository implements AuditLogRepository {
  private readonly entries: Collection<AuditEntry>;
  constructor(db: Database) {
    this.entries = db.collection<AuditEntry>("auditLog");
  }

  async record(entry: AuditEntry) {
    await this.entries.put(entry);
  }

  async page(query: AuditQuery) {
    return pageAuditEntries(await this.entries.all(), query);
  }
}
