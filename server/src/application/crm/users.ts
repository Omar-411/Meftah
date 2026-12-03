import type { ManagedAccount, NewStaffAccount, StaffAccountRole, StaffAccountUpdate, StaffWorkload } from "../../domain/account/managed-account";
import { MIN_PASSWORD_LENGTH } from "../../domain/account/managed-account";
import { scopeOf, type Session } from "../../domain/auth/session";
import { isValidEmail, isValidTunisianPhone } from "../../domain/shared/format";
import { fail, ok, type Result } from "../../domain/shared/result";
import { NotFoundError } from "../errors";
import { requireAdmin } from "../guards";
import type { Deps } from "../ports";

type DirectoryDeps = Pick<Deps, "directory">;
type WorkloadDeps = Pick<Deps, "listings" | "leads">;

/**
 * The agency team: admins and agents. Website visitor accounts are left out: the public site no longer needs one,
 * and the admin has nothing to manage about them.
 */
export async function listAccounts(deps: DirectoryDeps, session: Session | null): Promise<ManagedAccount[]> {
  requireAdmin(session);
  const accounts = await deps.directory.list();
  return accounts.filter((account) => account.role !== "user").sort((a, b) => a.fullName.localeCompare(b.fullName, "fr"));
}

export async function createStaffAccount(deps: DirectoryDeps, session: Session | null, input: NewStaffAccount): Promise<Result<ManagedAccount>> {
  requireAdmin(session);
  const fields: Record<string, string> = {};
  if (input.fullName.trim().length < 2) fields.fullName = "Indiquez le nom complet.";
  if (!isValidEmail(input.email)) fields.email = "Adresse e-mail invalide.";
  if (!isValidTunisianPhone(input.phone)) fields.phone = "Numéro invalide (ex. 98 123 456).";
  if (input.password.length < MIN_PASSWORD_LENGTH) fields.password = `${MIN_PASSWORD_LENGTH} caractères minimum.`;
  if (Object.keys(fields).length > 0) return fail("Vérifiez les champs signalés.", fields);
  return deps.directory.createStaff({ ...input, fullName: input.fullName.trim(), email: input.email.trim().toLowerCase(), jobTitle: input.jobTitle.trim() || (input.role === "admin" ? "Administrateur" : "Conseiller immobilier") });
}

export async function changeAccountRole(deps: DirectoryDeps, session: Session | null, accountId: string, role: StaffAccountRole): Promise<Result<true>> {
  const admin = requireAdmin(session);
  const account = await deps.directory.find(accountId);
  if (!account) throw new NotFoundError("Compte introuvable.");
  if (account.role === "user") return fail("Les comptes visiteurs ne peuvent pas devenir agents. Créez un compte agent.");
  if (account.id === admin.userId && role !== "admin") return fail("Vous ne pouvez pas retirer votre propre rôle d'administrateur.");
  if (account.role === role) return ok(true);
  if (account.role === "admin" && (await isLastActiveAdmin(deps, account.id))) return fail("Il doit rester au moins un administrateur actif.");
  await deps.directory.setRole(account.id, role);
  return ok(true);
}

export async function setAccountActive(deps: DirectoryDeps, session: Session | null, accountId: string, active: boolean): Promise<Result<true>> {
  const admin = requireAdmin(session);
  const account = await deps.directory.find(accountId);
  if (!account) throw new NotFoundError("Compte introuvable.");
  if (account.active === active) return ok(true);
  if (!active && account.id === admin.userId) return fail("Vous ne pouvez pas désactiver votre propre compte.");
  if (!active && account.role === "admin" && (await isLastActiveAdmin(deps, account.id))) return fail("Il doit rester au moins un administrateur actif.");
  await deps.directory.setActive(account.id, active);
  return ok(true);
}

/** Admin edit of a team member: identity, role and, optionally, a new password. */
export async function updateStaffAccount(
  deps: DirectoryDeps,
  session: Session | null,
  accountId: string,
  input: StaffAccountUpdate & { readonly password?: string },
): Promise<Result<ManagedAccount>> {
  const admin = requireAdmin(session);
  const account = await deps.directory.find(accountId);
  if (!account) throw new NotFoundError("Compte introuvable.");
  if (account.role === "user") return fail("Les comptes visiteurs ne se modifient pas ici.");

  const fields: Record<string, string> = {};
  if (input.fullName.trim().length < 2) fields.fullName = "Indiquez le nom complet.";
  if (!isValidEmail(input.email)) fields.email = "Adresse e-mail invalide.";
  if (!isValidTunisianPhone(input.phone)) fields.phone = "Numéro invalide (ex. 98 123 456).";
  const password = input.password ?? "";
  if (password !== "" && password.length < MIN_PASSWORD_LENGTH) fields.password = `${MIN_PASSWORD_LENGTH} caractères minimum.`;
  if (account.id === admin.userId && input.role !== "admin") fields.role = "Vous ne pouvez pas retirer votre propre rôle d'administrateur.";
  if (Object.keys(fields).length > 0) return fail("Vérifiez les champs signalés.", fields);
  if (account.role === "admin" && input.role !== "admin" && (await isLastActiveAdmin(deps, account.id))) {
    return fail("Il doit rester au moins un administrateur actif.", { role: "Dernier administrateur actif." });
  }

  const updated = await deps.directory.update(account.id, {
    fullName: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    jobTitle: input.jobTitle.trim(),
    role: input.role,
  });
  if (!updated.ok) return updated;
  if (password !== "") await deps.directory.setPassword(account.id, password);
  return updated;
}

/** Admin reset of a team member's password (no current password needed). */
export async function resetStaffPassword(deps: DirectoryDeps, session: Session | null, accountId: string, password: string): Promise<Result<true>> {
  requireAdmin(session);
  const account = await deps.directory.find(accountId);
  if (!account || account.role === "user") throw new NotFoundError("Compte introuvable.");
  if (password.length < MIN_PASSWORD_LENGTH) return fail("Mot de passe trop court.", { password: `${MIN_PASSWORD_LENGTH} caractères minimum.` });
  await deps.directory.setPassword(account.id, password);
  return ok(true);
}

/** Biens and prospects held by each team member (the team page shows it, deletion transfers it). */
export async function teamWorkload(deps: WorkloadDeps, session: Session | null): Promise<Record<string, StaffWorkload>> {
  const admin = requireAdmin(session);
  const scope = scopeOf(admin);
  const [listings, leads] = await Promise.all([deps.listings.list(scope, {}), deps.leads.list(scope, {})]);
  const workload: Record<string, { listings: number; leads: number }> = {};
  const entry = (id: string) => (workload[id] ??= { listings: 0, leads: 0 });
  for (const listing of listings) entry(listing.agentId).listings += 1;
  for (const lead of leads) entry(lead.agentId).leads += 1;
  return workload;
}

/**
 * Deletes a team member. Their biens, prospects, rendez-vous and tasks go to `transferTo` (required when they hold any).
 * Someone with recorded sales is kept (deactivate instead): commissions and reports must still name them.
 */
export async function deleteStaffAccount(
  deps: DirectoryDeps & WorkloadDeps & Pick<Deps, "deals">,
  session: Session | null,
  accountId: string,
  transferTo: string | null,
): Promise<Result<true>> {
  const admin = requireAdmin(session);
  const account = await deps.directory.find(accountId);
  if (!account) throw new NotFoundError("Compte introuvable.");
  if (account.id === admin.userId) return fail("Vous ne pouvez pas supprimer votre propre compte.");
  if (account.role === "admin" && (await isLastActiveAdmin(deps, account.id))) return fail("Il doit rester au moins un administrateur actif.");

  const deals = await deps.deals.list(scopeOf(admin));
  if (deals.some((deal) => deal.agentId === account.id)) {
    return fail("Ce membre a des ventes ou locations enregistrées : désactivez plutôt son compte pour garder l'historique des commissions.");
  }

  const held = (await teamWorkload(deps, session))[account.id] ?? { listings: 0, leads: 0 };
  const target = transferTo ? await deps.directory.find(transferTo) : null;
  if (transferTo) {
    if (!target || target.id === account.id || target.role === "user" || !target.active) {
      return fail("Choisissez un membre actif de l'équipe.", { transferTo: "Membre invalide." });
    }
  } else if (held.listings + held.leads > 0) {
    return fail("Choisissez à qui transférer ses biens et prospects.", { transferTo: "Obligatoire." });
  }

  await deps.directory.remove(account.id, target?.id ?? null);
  return ok(true);
}

async function isLastActiveAdmin(deps: DirectoryDeps, accountId: string): Promise<boolean> {
  const others = (await deps.directory.list()).filter((account) => account.role === "admin" && account.active && account.id !== accountId);
  return others.length === 0;
}
