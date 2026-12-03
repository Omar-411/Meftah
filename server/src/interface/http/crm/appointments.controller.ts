import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query } from "@nestjs/common";
import type { z } from "zod";
import { deleteAppointment, scheduleAppointment } from "../../../application/crm/appointments";
import { getAppointmentRecord, listAppointmentRecords, updateAppointmentRecord } from "../../../application/crm/records";
import type { Deps } from "../../../application/ports";
import type { Session } from "../../../domain/auth/session";
import { DEPS } from "../../tokens";
import { appointmentBody, appointmentUpdateBody } from "../schemas";
import { Audit, findAppointment } from "../audit";
import { CurrentSession } from "../session";
import { unwrap, ZodPipe } from "../zod";

const parseDate = (raw: string | undefined, name: string) => {
  if (!raw) return undefined;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) throw new BadRequestException(`${name} invalide.`);
  return date;
};

@Controller("crm/appointments")
export class CrmAppointmentsController {
  constructor(@Inject(DEPS) private readonly deps: Deps) {}

  @Get()
  list(@CurrentSession() session: Session | null, @Query("from") from?: string, @Query("to") to?: string, @Query("leadId") leadId?: string) {
    return listAppointmentRecords(this.deps, session, { from: parseDate(from, "from"), to: parseDate(to, "to"), leadId });
  }

  @Get(":id")
  one(@Param("id") id: string, @CurrentSession() session: Session | null) {
    return getAppointmentRecord(this.deps, session, id);
  }

  @Post()
  @Audit("appointment.create", { resolve: findAppointment })
  async create(@Body(new ZodPipe(appointmentBody)) body: z.infer<typeof appointmentBody>, @CurrentSession() session: Session | null) {
    return unwrap(await scheduleAppointment(this.deps, session, body, new Date()));
  }

  /** Status, type, property, goal and report can change; the front sends the whole record and the rest is ignored. */
  @Patch(":id")
  @Audit("appointment.update", { resolve: findAppointment })
  async update(@Param("id") id: string, @Body(new ZodPipe(appointmentUpdateBody)) body: z.infer<typeof appointmentUpdateBody>, @CurrentSession() session: Session | null) {
    return unwrap(await updateAppointmentRecord(this.deps, session, id, body));
  }

  @Delete(":id")
  @Audit("appointment.delete", { resolve: findAppointment, before: true })
  @HttpCode(204)
  async remove(@Param("id") id: string, @CurrentSession() session: Session | null) {
    await deleteAppointment(this.deps, session, id);
  }
}
