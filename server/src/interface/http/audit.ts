import { Inject, Injectable, Logger, SetMetadata, type CallHandler, type ExecutionContext, type NestInterceptor } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { randomUUID } from "node:crypto";
import { from, mergeMap, type Observable } from "rxjs";
import type { Deps } from "../../application/ports";
import type { AuditAction, AuditEntry } from "../../domain/audit/audit";
import type { Role } from "../../domain/auth/session";
import { DEPS } from "../tokens";
import type { SessionRequest } from "./session";

/** Finds the record an action is about, so the log can name it ("Villa à Gammarth (BTV7002)"). */
type Resolver = (deps: Deps, key: string | null, response: unknown) => Promise<unknown>;

interface AuditOptions {
  readonly action: AuditAction;
  /** Route parameter holding the record id (default "id"). */
  readonly param?: string;
  readonly resolve?: Resolver;
  /** Resolve before the handler runs: needed for deletes, the record is gone afterwards. */
  readonly before?: boolean;
  /** The action has no record to name (login, own profile, agency settings). */
  readonly noTarget?: boolean;
  /** The actor is a site visitor: their name comes from this body field. */
  readonly visitorNameField?: string;
}

const AUDIT_KEY = "audit";

/**
 * Marks a handler as an action for the activity log. The global AuditInterceptor writes the entry
 * once the handler has succeeded; failed or refused requests are not logged.
 */
export const Audit = (action: AuditAction, options: Omit<AuditOptions, "action"> = {}) => SetMetadata(AUDIT_KEY, { action, ...options } satisfies AuditOptions);

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

interface Described {
  readonly id: string | null;
  readonly label: string | null;
  readonly ref: string | null;
}

const NOTHING: Described = { id: null, label: null, ref: null };

function describe(record: unknown): Described {
  if (!record || typeof record !== "object") return NOTHING;
  const fields = record as Record<string, unknown>;
  const ref = text(fields.ref);
  const name = text(fields.title) ?? text(fields.fullName) ?? text(fields.name) ?? text(fields.displayName) ?? text(fields.label);
  return { id: text(fields.id), label: ref && name ? `${name} (${ref})` : (name ?? ref), ref };
}

/** Ready-made resolvers for the records the CRM changes. */
export const findListing: Resolver = (deps, id) => (id ? deps.listings.findById(id) : Promise.resolve(null));
export const findLead: Resolver = (deps, id) => (id ? deps.leads.findById(id) : Promise.resolve(null));
export const findTask: Resolver = (deps, id) => (id ? deps.tasks.findById(id) : Promise.resolve(null));
export const findAccount: Resolver = (deps, id) => (id ? deps.directory.find(id) : Promise.resolve(null));
export const findListingBySlug: Resolver = (deps, slug) => (slug ? deps.publicListings.findBySlug(slug) : Promise.resolve(null));
/** An appointment reads as "avec <prospect>". */
export const findAppointment: Resolver = async (deps, id) => {
  const appointment = id ? await deps.appointments.findById(id) : null;
  const lead = appointment ? await deps.leads.findById(appointment.leadId) : null;
  return appointment ? { id: appointment.id, label: lead ? `avec ${lead.fullName}` : null } : null;
};
/** A deal is named after its listing. */
export const findDealListing: Resolver = async (deps, _id, response) => {
  const listingId = text((response as { listingId?: unknown } | null)?.listingId);
  const listing = listingId ? await deps.listings.findById(listingId) : null;
  return listing ? { id: text((response as { id?: unknown }).id), title: listing.title, ref: listing.ref } : null;
};

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger("Audit");

  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(DEPS) private readonly deps: Deps,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const options = this.reflector.get<AuditOptions | undefined>(AUDIT_KEY, context.getHandler());
    if (!options || context.getType() !== "http") return next.handle();

    const request = context.switchToHttp().getRequest<SessionRequest>();
    const key = text(request.params?.[options.param ?? "id"]);
    const before = options.before && options.resolve ? describe(await this.safely(() => options.resolve!(this.deps, key, undefined))) : NOTHING;

    return next.handle().pipe(mergeMap((response) => from(this.record(options, request, key, before, response).then(() => response))));
  }

  private async safely<T>(work: () => Promise<T>): Promise<T | null> {
    try {
      return await work();
    } catch {
      return null;
    }
  }

  /** Never fails the request: an action that succeeded stays successful even if its log line cannot be written. */
  private async record(options: AuditOptions, request: SessionRequest, key: string | null, before: Described, response: unknown) {
    try {
      const fromResponse = describe(response);
      const resolved =
        options.resolve && !options.before ? describe(await this.safely(() => options.resolve!(this.deps, key ?? fromResponse.id, response))) : NOTHING;
      const session = request.session ?? null;
      // A login has no session yet: the response says who signed in.
      const signedIn = options.action === "auth.login" ? (response as { user?: { id: string; fullName: string; role: Role } } | null)?.user : undefined;
      const visitorName = options.visitorNameField ? text((request.body as Record<string, unknown> | undefined)?.[options.visitorNameField]) : null;

      const entry: AuditEntry = {
        id: randomUUID(),
        at: new Date().toISOString(),
        action: options.action,
        actorId: session?.userId ?? signedIn?.id ?? null,
        actorName: session?.displayName ?? signedIn?.fullName ?? visitorName ?? "Visiteur du site",
        actorRole: session?.role ?? signedIn?.role ?? "visitor",
        targetId: options.noTarget ? null : (before.id ?? resolved.id ?? key ?? fromResponse.id),
        targetLabel: options.noTarget ? null : (before.label ?? resolved.label ?? fromResponse.label ?? key),
        targetRef: options.noTarget ? null : (before.ref ?? resolved.ref ?? fromResponse.ref),
      };
      await this.deps.audit.record(entry);
    } catch (error) {
      this.logger.warn(`Action non journalisée (${options.action}) : ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
