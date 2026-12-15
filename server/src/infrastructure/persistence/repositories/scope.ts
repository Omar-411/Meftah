import type { StaffScope } from "../../../domain/auth/session";

/**
 * The `agentId` condition for records a staff scope may see, combined with an optional agent filter.
 * `null` means the two exclude each other (an agent filtering on someone else): the answer is empty without a query.
 */
export function agentCondition(scope: StaffScope, requested?: string): string | undefined | null {
  if (scope.kind === "all") return requested || undefined;
  if (requested && requested !== scope.agentId) return null;
  return scope.agentId;
}

export const includesText = (values: readonly string[], needle: string) => values.some((value) => value.toLowerCase().includes(needle.toLowerCase()));
