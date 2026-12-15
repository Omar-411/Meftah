import { Inject, Injectable, Logger, OnApplicationShutdown, OnModuleInit } from "@nestjs/common";
import { ENV, type Env } from "../../config/env";
import type { Database } from "../../infrastructure/persistence/database";
import { CollectionAuditLogRepository } from "../../infrastructure/persistence/repositories/audit";
import { DATABASE } from "../tokens";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Keeps the activity log (CRM "Timestamps") to AUDIT_RETENTION_DAYS: entries older than that are deleted shortly after
 * start-up and then once a day. AUDIT_RETENTION_DAYS=0 keeps everything. A failure is logged and retried the next day.
 */
@Injectable()
export class AuditRetention implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger("Journal");
  private timers: NodeJS.Timeout[] = [];

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onModuleInit() {
    if (this.env.AUDIT_RETENTION_DAYS === 0) return;
    // Not during start-up itself: the first purge waits a minute so it never slows the boot or the health check.
    const first = setTimeout(() => void this.purge(), 60_000);
    const daily = setInterval(() => void this.purge(), DAY_MS);
    first.unref();
    daily.unref();
    this.timers = [first, daily];
  }

  onApplicationShutdown() {
    for (const timer of this.timers) clearTimeout(timer);
  }

  async purge(now = new Date()): Promise<number> {
    try {
      const cutoff = new Date(now.getTime() - this.env.AUDIT_RETENTION_DAYS * DAY_MS);
      const removed = await new CollectionAuditLogRepository(this.db).purgeBefore(cutoff);
      if (removed > 0) this.logger.log(`${removed} entrée(s) de plus de ${this.env.AUDIT_RETENTION_DAYS} jours supprimée(s).`);
      return removed;
    } catch (error) {
      this.logger.error(`Échec du nettoyage du journal : ${error instanceof Error ? error.message : String(error)}`);
      return 0;
    }
  }
}
