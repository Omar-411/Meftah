import type { Metadata } from "next";
import Link from "next/link";
import { getAppointmentDetail } from "@/application/crm/appointments";
import { setAppointmentStatusAction } from "@/app/actions/crm";
import { APPOINTMENT_KIND_ICONS, APPOINTMENT_KIND_LABELS, endsAt } from "@/domain/appointment/appointment";
import { formatLongDateFr, formatTimeFr, telLink, toMonthKey, whatsappLink } from "@/domain/shared/format";
import { getDeps } from "@/infrastructure/container";
import { AppointmentReportForm } from "@/components/crm/appointment-report-form";
import { AppointmentStatusBadge } from "@/components/crm/badges";
import { DeleteAppointmentButton } from "@/components/crm/delete-appointment-button";
import { PageHeader } from "@/components/crm/page-header";
import { ActionForm } from "@/components/ui/action-form";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Panel } from "@/components/ui/panel";
import { loadOrRedirect, requireStaffPage } from "../../_lib/guard";

export const metadata: Metadata = { title: "Rendez-vous" };

export default async function AppointmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireStaffPage(`/crm/rendez-vous/${id}`);
  const { appointment, leadName, leadPhone, listing, agentName, listingOptions } = await loadOrRedirect(() => getAppointmentDetail(getDeps(), session, id));

  const start = new Date(appointment.startsAt);
  const facts: ReadonlyArray<{ icon: string; label: string; value: React.ReactNode }> = [
    { icon: "schedule", label: "Quand", value: `${formatLongDateFr(start)} · ${formatTimeFr(start)} – ${formatTimeFr(endsAt(appointment))}` },
    {
      icon: "person",
      label: "Client",
      value: (
        <Link href={`/crm/prospects/${appointment.leadId}`} className="text-action hover:underline">
          {leadName}
        </Link>
      ),
    },
    {
      icon: "home_work",
      label: "Bien",
      value: listing ? (
        <Link href={`/crm/biens/${listing.ref}/modifier`} className="text-action hover:underline">
          {listing.ref} · {listing.title}
        </Link>
      ) : (
        "Aucun bien en particulier"
      ),
    },
    ...(session.role === "admin" ? [{ icon: "badge", label: "Agent", value: agentName }] : []),
  ];

  return (
    <>
      <Link href={`/crm/rendez-vous?mois=${toMonthKey(start)}`} className="mb-space-sm inline-flex items-center gap-1 font-label-md text-label-md text-on-surface-variant hover:text-primary">
        <Icon name="arrow_back" className="text-[18px]" />
        Calendrier
      </Link>
      <PageHeader
        title={`${APPOINTMENT_KIND_LABELS[appointment.kind]} avec ${leadName}`}
        subtitle={`${formatLongDateFr(start)} à ${formatTimeFr(start)}`}
        actions={
          <>
            <AppointmentStatusBadge status={appointment.status} />
            {appointment.status === "scheduled" ? (
              <>
                <ActionForm action={setAppointmentStatusAction.bind(null, appointment.id, "done")}>
                  <Button type="submit" variant="secondary">
                    <Icon name="check_circle" className="text-[20px]" />
                    Marquer effectué
                  </Button>
                </ActionForm>
                <ActionForm action={setAppointmentStatusAction.bind(null, appointment.id, "cancelled")}>
                  <Button type="submit" variant="danger-ghost">
                    <Icon name="cancel" className="text-[20px]" />
                    Annuler
                  </Button>
                </ActionForm>
              </>
            ) : (
              <ActionForm action={setAppointmentStatusAction.bind(null, appointment.id, "scheduled")}>
                <Button type="submit" variant="ghost">
                  <Icon name="undo" className="text-[20px]" />
                  Remettre en planifié
                </Button>
              </ActionForm>
            )}
            <DeleteAppointmentButton
              id={appointment.id}
              label={`${APPOINTMENT_KIND_LABELS[appointment.kind]} avec ${leadName} · ${formatLongDateFr(start)} à ${formatTimeFr(start)}`}
              backTo={`/crm/rendez-vous?mois=${toMonthKey(start)}`}
            />
          </>
        }
      />

      <div className="grid gap-space-lg lg:grid-cols-[1fr_320px]">
        <Panel icon="edit_note" title="Objectif et compte rendu">
          <AppointmentReportForm appointment={appointment} listingOptions={listingOptions} />
        </Panel>

        <div className="space-y-space-lg">
          <Panel icon={APPOINTMENT_KIND_ICONS[appointment.kind]} accent="orange" title="Détails">
            <dl className="space-y-space-md">
              {facts.map((fact) => (
                <div key={fact.label} className="flex gap-space-sm">
                  <Icon name={fact.icon} className="mt-0.5 text-[20px] text-on-surface-variant" />
                  <div className="min-w-0">
                    <dt className="font-label-sm text-label-sm text-on-surface-variant">{fact.label}</dt>
                    <dd className="font-body-md text-body-md text-on-surface">{fact.value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </Panel>

          {leadPhone && (
            <Panel icon="contact_phone" accent="teal" title="Contacter">
              <p className="mb-space-md font-body-md text-body-md text-on-surface">{leadPhone}</p>
              <div className="grid grid-cols-2 gap-space-sm">
                <ButtonLink href={telLink(leadPhone)} variant="secondary" size="sm">
                  <Icon name="call" className="text-[18px]" />
                  Appeler
                </ButtonLink>
                <ButtonLink href={whatsappLink(leadPhone)} variant="whatsapp" size="sm">
                  <Icon name="chat" className="text-[18px]" />
                  WhatsApp
                </ButtonLink>
              </div>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
