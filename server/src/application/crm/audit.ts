import type { AuditPage, AuditQuery } from "../../domain/audit/audit";
import type { Session } from "../../domain/auth/session";
import { requireAdmin } from "../guards";
import type { Deps } from "../ports";

/** The activity log ("Timestamps"): admins only, since it shows what every member of the team did. */
export async function listAuditLog(deps: Pick<Deps, "audit">, session: Session | null, query: AuditQuery): Promise<AuditPage> {
  requireAdmin(session);
  return deps.audit.page(query);
}
