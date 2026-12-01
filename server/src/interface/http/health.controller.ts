import { Controller, Get, HttpCode, HttpStatus, Inject, Res } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import type { Response } from "express";
import { ENV, type Env } from "../../config/env";
import type { Database } from "../../infrastructure/persistence/database";
import { DATABASE } from "../tokens";

/** Paths served outside the global "/api" prefix too, so a platform health check can use either. */
export const HEALTH_PATHS = ["health", "api/health"];

const DB_TIMEOUT_MS = 3_000;

/**
 * GET /health (and /api/health) for uptime checks, e.g. Render's "Health Check Path".
 * 200 when the API and its database answer; 503 when the database does not, so the platform sees the outage.
 * Reveals nothing sensitive: no connection string, no counts, no versions of dependencies.
 */
@SkipThrottle()
@Controller(HEALTH_PATHS)
export class HealthController {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  async check(@Res({ passthrough: true }) response: Response) {
    const started = Date.now();
    const database = await this.pingDatabase();
    if (database !== "ok") response.status(HttpStatus.SERVICE_UNAVAILABLE);
    return {
      status: database === "ok" ? "ok" : "error",
      database,
      driver: this.env.DB_DRIVER,
      responseMs: Date.now() - started,
      uptimeSeconds: Math.round(process.uptime()),
      time: new Date().toISOString(),
    };
  }

  /** The cheapest real round trip: read the one-document agency collection. */
  private async pingDatabase(): Promise<"ok" | "unreachable" | "timeout"> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<"timeout">((resolve) => {
      timer = setTimeout(() => resolve("timeout"), DB_TIMEOUT_MS);
    });
    try {
      return await Promise.race([this.db.collection("agency").all().then(() => "ok" as const), timeout]);
    } catch {
      return "unreachable";
    } finally {
      clearTimeout(timer);
    }
  }
}
