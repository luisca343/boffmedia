export type AccountRole = 'TITULAR' | 'MIEMBRO';
export type InviteStatus = 'pending' | 'accepted' | 'declined';

/** One invitation joined with the account and both players' names. uuids stay server-side. */
export interface InviteRecord {
  id: number;
  accountId: number;
  accountName: string;
  inviterUuid: string;
  inviterName: string;
  inviteeUuid: string;
  inviteeName: string;
  dailyLimit: number | null;
  status: InviteStatus;
  createdAt: Date;
}

/** One player using a shared account, with the MAIN account id that identifies them to clients. */
export interface MemberRecord {
  uuid: string;
  name: string;
  memberAccountId: number;
  role: AccountRole;
  dailyLimit: number | null;
  spentToday: number;
}

export interface IStarbankMemberRepository {
  /**
   * Opens (or re-opens, after a decline or a removal) the one invitation row of this account +
   * player. Throws ConflictError BANK_ALREADY_MEMBER if they already use the account and
   * BANK_ACCOUNT_ARCHIVED if it is archived. `created` is false when an identical pending
   * invitation already existed (only its limit was refreshed), so the caller does not notify twice.
   */
  createInvite(data: {
    accountId: number;
    inviteeUuid: string;
    inviterUuid: string;
    /** null = no daily cap; callers must pass it on purpose (never default it). */
    dailyLimit: number | null;
  }): Promise<{ invite: InviteRecord; created: boolean }>;
  findInvite(id: number): Promise<InviteRecord | null>;
  listPendingFor(inviteeUuid: string): Promise<InviteRecord[]>;
  listPendingForAccount(accountId: number): Promise<InviteRecord[]>;
  /**
   * Accepts in ONE transaction: locks the invitation, locks the account, inserts the MIEMBRO
   * link with the invited limit and marks the invitation accepted. Only the invitee may.
   */
  accept(id: number, inviteeUuid: string): Promise<InviteRecord>;
  decline(id: number, inviteeUuid: string): Promise<InviteRecord>;
  listMembers(accountId: number): Promise<MemberRecord[]>;
  roleOf(accountId: number, uuid: string): Promise<AccountRole | null>;
  /** Locks the account row (so an in-flight transfer finishes first) and changes a MIEMBRO's limit. */
  setLimit(
    accountId: number,
    memberUuid: string,
    /** null = no daily cap; callers must pass it on purpose (never default it). */
    dailyLimit: number | null,
  ): Promise<boolean>;
  /** Locks the account row and deletes a MIEMBRO's link: the next read or payment is refused. */
  remove(accountId: number, memberUuid: string): Promise<boolean>;
}
