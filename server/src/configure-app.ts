import type { NestExpressApplication } from "@nestjs/platform-express";
import helmet from "helmet";
import type { Env } from "./config/env";
import { HEALTH_PATHS } from "./interface/http/health.controller";

export const JSON_BODY_LIMIT = "12mb";

/** Shared by main.ts and the e2e tests so both run the same HTTP setup. */
export function configureApp(app: NestExpressApplication, env: Pick<Env, "corsOrigins">) {
  // Everything lives under /api, except the health check which also answers at /health for hosting platforms.
  app.setGlobalPrefix("api", { exclude: HEALTH_PATHS });
  // Listing photos travel as data URLs inside the listing (the front downsizes them and caps the form at 10 MB).
  // Replace with a file-upload endpoint before photos become large or numerous.
  app.useBodyParser("json", { limit: JSON_BODY_LIMIT });
  app.use(helmet());
  app.enableCors({ origin: [...env.corsOrigins], credentials: true });
  app.enableShutdownHooks();
}
