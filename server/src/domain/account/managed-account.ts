import type { Role } from "../auth/session";

/** An account as the admin sees it in the users page, whatever its role. */
export interface ManagedAccount {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
  readonly role: Role;
  readonly active: boolean;
  /** Shown on listings ("Conseiller immobilier"); empty for visitor accounts. */
  readonly jobTitle: string;
}

export type StaffAccountRole = Exclude<Role, "user">;

export interface NewStaffAccount {
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
  readonly role: StaffAccountRole;
  readonly jobTitle: string;
  readonly password: string;
}

/** What the admin can change on a team member's account. */
export interface StaffAccountUpdate {
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
  readonly jobTitle: string;
  readonly role: StaffAccountRole;
}

/** What a team member is responsible for: it must go to a colleague before the account can be deleted. */
export interface StaffWorkload {
  readonly listings: number;
  readonly leads: number;
}

export const MIN_PASSWORD_LENGTH = 8;
