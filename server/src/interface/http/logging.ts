import { ConsoleLogger, Logger } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import type { SessionRequest } from "./session";

/** Nest's own start-up chatter: one line per module and per route. Shown only with LOG_VERBOSE=true. */
const NOISY_CONTEXTS = new Set(["InstanceLoader", "RoutesResolver", "RouterExplorer", "NestFactory", "NestApplication"]);

/** Nest's console logger, minus the start-up noise, so requests and real events stand out in the terminal. */
export class AppLogger extends ConsoleLogger {
  constructor(private readonly verbose_: boolean) {
    super();
  }

  override log(message: unknown, ...rest: unknown[]) {
    const context = rest[rest.length - 1];
    if (!this.verbose_ && typeof context === "string" && NOISY_CONTEXTS.has(context)) return;
    super.log(message, ...rest);
  }
}

/** Set by the exception filter so the request line says why a call was refused. */
export const ERROR_MESSAGE_LOCAL = "errorMessage";

const SLOW_MS = 1000;
const QUIET_PATHS = new Set(["/health", "/api/health"]);

/**
 * One line per request once it is answered: method, path, status, duration and who called.
 * 4xx are warnings with the reason, 5xx errors. The query string is left out (it can hold phone numbers),
 * and so are health pings and CORS preflights.
 */
export function requestLogger() {
  const logger = new Logger("HTTP");
  return (request: Request, response: Response, next: NextFunction) => {
    if (request.method === "OPTIONS" || QUIET_PATHS.has(request.path)) return next();
    const started = process.hrtime.bigint();
    response.on("finish", () => {
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      const session = (request as SessionRequest).session;
      const who = session ? `${session.displayName} (${session.role})` : "visiteur";
      const status = response.statusCode;
      const reason = status >= 400 ? (response.locals[ERROR_MESSAGE_LOCAL] as string | undefined) : undefined;
      const line = [
        `${request.method.padEnd(6)} ${request.originalUrl.split("?")[0]} → ${status}`,
        `${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms${ms >= SLOW_MS ? " (lent)" : ""}`,
        who,
        reason,
      ]
        .filter(Boolean)
        .join(" · ");
      if (status >= 500) logger.error(line);
      else if (status >= 400 || ms >= SLOW_MS) logger.warn(line);
      else logger.log(line);
    });
    next();
  };
}
