import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from "@nestjs/common";
import type { Response } from "express";
import { ForbiddenError, NotFoundError } from "../../../application/errors";
import { PhotoStorageError } from "../../../infrastructure/media/photo-storage";
import { ERROR_MESSAGE_LOCAL } from "../logging";
import type { SessionRequest } from "../session";

/** Sends the error body and keeps its message for the request log line. */
function reply(response: Response, status: number, body: { message: unknown; fields?: unknown }) {
  const fields = body.fields && typeof body.fields === "object" ? Object.keys(body.fields) : [];
  response.locals[ERROR_MESSAGE_LOCAL] = fields.length > 0 ? `${String(body.message)} (${fields.join(", ")})` : String(body.message);
  return response.status(status).json(body);
}

@Catch()
export class DomainExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger("Http");

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<SessionRequest>();

    if (exception instanceof ForbiddenError) {
      // No session at all means "log in", not "you may not".
      const status = request.session ? 403 : 401;
      return reply(response, status, { message: exception.message });
    }
    if (exception instanceof NotFoundError) return reply(response, 404, { message: exception.message });
    // The photo host is down or refused the file: say so, rather than a generic 500.
    if (exception instanceof PhotoStorageError) return reply(response, 502, { message: exception.message });

    if (exception instanceof HttpException) {
      const body = exception.getResponse();
      const payload = typeof body === "string" ? { message: body } : (body as { message?: unknown; fields?: unknown });
      const message = Array.isArray(payload.message) ? payload.message.join(" ") : (payload.message ?? exception.message);
      return reply(response, exception.getStatus(), { message, ...(payload.fields ? { fields: payload.fields } : {}) });
    }

    if (typeof exception === "object" && exception !== null && (exception as { status?: unknown }).status === 413) {
      return reply(response, 413, { message: "Les photos sont trop lourdes. Retirez-en ou utilisez des images plus petites." });
    }

    const detail = exception instanceof Error ? (exception.stack ?? exception.message) : String(exception);
    this.logger.error(`${request.method} ${request.originalUrl.split("?")[0]} a échoué :\n${detail}`);
    return reply(response, 500, { message: "Erreur interne du serveur." });
  }
}
