import type { AccountShare, SBInvite, SBMember } from "../_types";

/** The default daily limit an invited member starts with (the server's default too). */
export const DEFAULT_DAILY_LIMIT = 5000;

/** Limits offered when inviting; null = «Sin límite» (no daily cap). 0 stays valid on the API but is no preset. */
export const LIMIT_PRESETS: readonly (number | null)[] = [1000, 5000, 20000, null];

/** The share fields of an accounts-list row, read through the local type (see `_types.ts`). */
export function shareOf(account: object): AccountShare {
  return account as AccountShare;
}

/** A shared account has more than one member (the Titular alone is a private account). */
export function isSharedAccount(account: object): boolean {
  return (shareOf(account).memberCount ?? 1) > 1;
}

/** The player is a Miembro (not the Titular) of this account: no rename, archive, invite or limits. */
export function isMiembro(account: object): boolean {
  return shareOf(account).role === "MIEMBRO";
}

/** Accounts that can be the landing account of a Pedir request: never one the player only uses as a Miembro. */
export function canReceiveRequests<T extends object>(accounts: readonly T[]): T[] {
  return accounts.filter((a) => !isMiembro(a));
}

/** What a Miembro can still pay today: limit minus spent, never negative. */
export function limitLeft(member: Pick<SBMember, "dailyLimit" | "spentToday">): number | null {
  if (member.dailyLimit == null) return null;
  return Math.max(0, member.dailyLimit - member.spentToday);
}

/** Remaining daily limit by account id, for `ticketBlockers`; empty unless the player is a Miembro with a limit. */
export function limitsFor(accountId: number | null, member: Pick<SBMember, "dailyLimit" | "spentToday"> | undefined): ReadonlyMap<number, number> {
  const left = member ? limitLeft(member) : null;
  return accountId != null && left != null ? new Map([[accountId, left]]) : new Map();
}

/** The movements of one player (matched by the name the API gives as «por <jugador>»); null = everybody. */
export function filterByActor<T extends { raw: { actorName?: string } }>(rows: readonly T[], who: string | null): T[] {
  return who == null ? [...rows] : rows.filter((r) => r.raw.actorName === who);
}

/** The distinct players who made the given movements, by name. */
export function actorsOf(rows: readonly { raw: { actorName?: string } }[]): string[] {
  return [...new Set(rows.flatMap((r) => (r.raw.actorName ? [r.raw.actorName] : [])))].sort((a, b) => a.localeCompare(b));
}

/** Titular first, then the player, then the rest by name. */
export function sortMembers(members: readonly SBMember[]): SBMember[] {
  return [...members].sort(
    (a, b) => Number(b.role === "TITULAR") - Number(a.role === "TITULAR") || Number(b.isYou) - Number(a.isYou) || a.name.localeCompare(b.name),
  );
}

/** Invites still waiting for an answer. */
export function pendingInvites(invites: readonly SBInvite[]): SBInvite[] {
  return invites.filter((i) => i.status === "pending");
}

/** Players already in the account or already invited: they cannot be invited again. */
export function alreadyIn(members: readonly SBMember[], invites: readonly SBInvite[]): Set<string> {
  return new Set([...members.map((m) => m.name), ...pendingInvites(invites).map((i) => i.inviteeName)].map((n) => n.toLowerCase()));
}
