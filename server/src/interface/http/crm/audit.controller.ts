import { Controller, Get, Inject, Query } from "@nestjs/common";
import { z } from "zod";
import { listAuditLog } from "../../../application/crm/audit";
import type { Deps } from "../../../application/ports";
import { AUDIT_CATEGORY_LABELS, AUDIT_PAGE_SIZE, type AuditCategory } from "../../../domain/audit/audit";
import type { Session } from "../../../domain/auth/session";
import { DEPS } from "../../tokens";
import { CurrentSession } from "../session";

const categories = Object.keys(AUDIT_CATEGORY_LABELS) as [AuditCategory, ...AuditCategory[]];
const optionalText = z.string().trim().min(1).optional().catch(undefined);

/** Lenient like the other table queries: a bad value falls back to its default. */
const auditQuery = z.object({
  category: z.enum(categories).optional().catch(undefined),
  actorId: optionalText,
  page: z.coerce.number().int().positive().catch(1),
  pageSize: z.coerce.number().int().positive().max(200).catch(AUDIT_PAGE_SIZE),
});

@Controller("crm/audit")
export class CrmAuditController {
  constructor(@Inject(DEPS) private readonly deps: Deps) {}

  /** The activity log, newest first. Admins only (checked in the use case). */
  @Get()
  list(@CurrentSession() session: Session | null, @Query() raw: Record<string, unknown>) {
    return listAuditLog(this.deps, session, auditQuery.parse(raw));
  }
}
