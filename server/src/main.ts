import "dotenv/config";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import { configureApp } from "./configure-app";
import { loadEnv, type Env } from "./config/env";
import { AppLogger, requestLogger } from "./interface/http/logging";

/** What this instance is plugged into, in a few lines, so a wrong .env is obvious at a glance. */
function logSummary(env: Env) {
  const logger = new Logger("Démarrage");
  const rows: Array<[string, string]> = [
    ["API", `http://localhost:${env.PORT}/api`],
    ["Base", env.DB_DRIVER === "mongo" ? `MongoDB (${env.MONGODB_DB})` : "mémoire (effacée à l'arrêt)"],
    ["Photos", env.CLOUDINARY_URL ? "Cloudinary" : "dans la base"],
    ["WhatsApp", env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN ? "Cloud API" : "journal seulement (non envoyé)"],
    ["Rappels", env.REMINDERS_ENABLED ? "activés" : "désactivés"],
    ["Journal", env.AUDIT_RETENTION_DAYS === 0 ? "conservé sans limite" : `${env.AUDIT_RETENTION_DAYS} jours`],
    ["CORS", env.corsOrigins.join(", ")],
    ["Logs", env.LOG_REQUESTS ? "une ligne par requête" : "requêtes masquées"],
  ];
  for (const [label, value] of rows) logger.log(`${label.padEnd(9)} ${value}`);
}

async function bootstrap() {
  const env = loadEnv();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: new AppLogger(env.LOG_VERBOSE) });
  if (env.LOG_REQUESTS) app.use(requestLogger());
  configureApp(app, env);
  await app.listen(env.PORT);
  logSummary(env);
}

void bootstrap();
