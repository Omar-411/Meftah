import { APPOINTMENT_STATUS_LABELS, type AppointmentStatus } from "@/domain/appointment/appointment";
import { statusLabel, type ListingStatus, type TransactionType, type Visibility } from "@/domain/listing/catalog";
import { STAGE_LABELS, TEMPERATURE_LABELS, type LeadStage, type LeadTemperature } from "@/domain/lead/lead";
import type { Tone } from "@/domain/shared/tone";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";

const STAGE_TONES: Record<LeadStage, Tone> = {
  new: "highlight",
  contacted: "info",
  visit_scheduled: "warning",
  negotiating: "warning",
  closed: "success",
  lost: "neutral",
};

export const StageBadge = ({ stage }: { stage: LeadStage }) => <Badge tone={STAGE_TONES[stage]}>{STAGE_LABELS[stage]}</Badge>;

const STATUS_TONES: Record<ListingStatus, Tone> = { available: "success", reserved: "warning", closed: "neutral" };

export const ListingStatusBadge = ({ status, transaction }: { status: ListingStatus; transaction: TransactionType }) => (
  <Badge tone={STATUS_TONES[status]}>{statusLabel(status, transaction)}</Badge>
);

export const VisibilityBadge = ({ visibility }: { visibility: Visibility }) =>
  visibility === "published" ? <Badge tone="info">En ligne</Badge> : <Badge tone="neutral">Brouillon</Badge>;

const APPOINTMENT_TONES: Record<AppointmentStatus, Tone> = { scheduled: "info", done: "success", cancelled: "neutral" };

export const AppointmentStatusBadge = ({ status, className }: { status: AppointmentStatus; className?: string }) => (
  <Badge tone={APPOINTMENT_TONES[status]} className={className}>{APPOINTMENT_STATUS_LABELS[status]}</Badge>
);

const TEMPERATURE_TONES: Record<LeadTemperature, Tone> = { hot: "danger", warm: "warning", cold: "info" };
const TEMPERATURE_ICONS: Record<LeadTemperature, string> = { hot: "local_fire_department", warm: "device_thermostat", cold: "ac_unit" };

const TEMPERATURE_SHORT: Record<LeadTemperature, string> = { hot: "Chaud", warm: "Tiède", cold: "Froid" };

/** Hot / warm / cold from the prospect's timeline and financing; nothing until the agent has asked. `short` drops "Client" where space is tight. */
export const TemperatureBadge = ({ temperature, short = false, className }: { temperature: LeadTemperature | null; short?: boolean; className?: string }) =>
  temperature ? (
    <Badge tone={TEMPERATURE_TONES[temperature]} className={className}>
      <Icon name={TEMPERATURE_ICONS[temperature]} className="mr-0.5 text-[14px]" />
      {short ? TEMPERATURE_SHORT[temperature] : TEMPERATURE_LABELS[temperature]}
    </Badge>
  ) : null;
