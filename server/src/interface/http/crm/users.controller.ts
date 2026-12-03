import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Put, Query } from "@nestjs/common";
import type { z } from "zod";
import type { Deps } from "../../../application/ports";
import { changeAccountRole, createStaffAccount, deleteStaffAccount, listAccounts, resetStaffPassword, setAccountActive, updateStaffAccount } from "../../../application/crm/users";
import type { Session } from "../../../domain/auth/session";
import { DEPS } from "../../tokens";
import { accountActiveBody, accountPasswordBody, accountRoleBody, accountUpdateBody, staffAccountBody } from "../schemas";
import { Audit, findAccount } from "../audit";
import { CurrentSession } from "../session";
import { unwrap, ZodPipe } from "../zod";

@Controller("crm/users")
export class CrmUsersController {
  constructor(@Inject(DEPS) private readonly deps: Deps) {}

  @Get()
  list(@CurrentSession() session: Session | null) {
    return listAccounts(this.deps, session);
  }

  @Post()
  @Audit("team.create")
  async create(@Body(new ZodPipe(staffAccountBody)) body: z.infer<typeof staffAccountBody>, @CurrentSession() session: Session | null) {
    return unwrap(await createStaffAccount(this.deps, session, body));
  }

  @Patch(":id/role")
  @Audit("team.role", { resolve: findAccount })
  async role(@Param("id") id: string, @Body(new ZodPipe(accountRoleBody)) body: z.infer<typeof accountRoleBody>, @CurrentSession() session: Session | null) {
    unwrap(await changeAccountRole(this.deps, session, id, body.role));
    return { ok: true };
  }

  @Patch(":id/active")
  @Audit("team.active", { resolve: findAccount })
  async active(@Param("id") id: string, @Body(new ZodPipe(accountActiveBody)) body: z.infer<typeof accountActiveBody>, @CurrentSession() session: Session | null) {
    unwrap(await setAccountActive(this.deps, session, id, body.active));
    return { ok: true };
  }

  @Put(":id")
  @Audit("team.update", { resolve: findAccount })
  async update(@Param("id") id: string, @Body(new ZodPipe(accountUpdateBody)) body: z.infer<typeof accountUpdateBody>, @CurrentSession() session: Session | null) {
    return unwrap(await updateStaffAccount(this.deps, session, id, body));
  }

  @Put(":id/password")
  @Audit("team.password", { resolve: findAccount })
  async password(@Param("id") id: string, @Body(new ZodPipe(accountPasswordBody)) body: z.infer<typeof accountPasswordBody>, @CurrentSession() session: Session | null) {
    unwrap(await resetStaffPassword(this.deps, session, id, body.password));
    return { ok: true };
  }

  /** ?transferTo=<member id>: who receives the deleted member's biens, prospects, rendez-vous and tasks. */
  @Delete(":id")
  @Audit("team.delete", { resolve: findAccount, before: true })
  async remove(@Param("id") id: string, @Query("transferTo") transferTo: string | undefined, @CurrentSession() session: Session | null) {
    unwrap(await deleteStaffAccount(this.deps, session, id, transferTo?.trim() || null));
    return { ok: true };
  }
}
