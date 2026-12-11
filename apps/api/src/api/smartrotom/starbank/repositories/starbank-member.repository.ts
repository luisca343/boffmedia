import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gte, inArray, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import {
  starBankAccountInvites,
  starBankAccounts,
  starBankTransactions,
  starBankUserAccounts,
} from '@/_db/schema/SmartRotomStarBank';
import {
  ConflictError,
  NotFoundError,
} from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import {
  AccountRole,
  IStarbankMemberRepository,
  InviteRecord,
  MemberRecord,
} from './interfaces/starbank-member.repository';
import { AccountType } from '../enums/account-type.enum';

type Db = MySql2Database<Record<string, never>>;

@Injectable()
export class StarbankMemberRepository implements IStarbankMemberRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  /** The SELECT every invitation read shares: the row plus the account and both players' names. */
  private selectInvites(db: Pick<Db, 'select'> = this.db) {
    const inviter = alias(rotomUsers, 'inviter');
    const invitee = alias(rotomUsers, 'invitee');
    return db
      .select({
        id: starBankAccountInvites.id,
        accountId: starBankAccountInvites.accountId,
        accountName: starBankAccounts.name,
        inviterUuid: starBankAccountInvites.inviterUuid,
        inviterName: inviter.username,
        inviteeUuid: starBankAccountInvites.inviteeUuid,
        inviteeName: invitee.username,
        dailyLimit: starBankAccountInvites.dailyLimit,
        status: starBankAccountInvites.status,
        createdAt: starBankAccountInvites.createdAt,
      })
      .from(starBankAccountInvites)
      .innerJoin(
        starBankAccounts,
        eq(starBankAccountInvites.accountId, starBankAccounts.id),
      )
      .innerJoin(
        inviter,
        eq(starBankAccountInvites.inviterUuid, inviter.uuid),
      )
      .innerJoin(
        invitee,
        eq(starBankAccountInvites.inviteeUuid, invitee.uuid),
      );
  }

  /** Locks the account row — the same lock every transfer out of it takes first. */
  private async lockAccount(tx: Pick<Db, 'select'>, accountId: number) {
    const [account] = await tx
      .select({
        id: starBankAccounts.id,
        archivedAt: starBankAccounts.archivedAt,
      })
      .from(starBankAccounts)
      .where(eq(starBankAccounts.id, accountId))
      .for('update');
    if (!account) {
      throw new NotFoundError(
        ApiErrorCode.BANK_SOURCE_ACCOUNT_NOT_FOUND,
        `Account ${accountId} does not exist`,
      );
    }
    return account;
  }

  private archived(): ConflictError {
    return new ConflictError(
      ApiErrorCode.BANK_ACCOUNT_ARCHIVED,
      'Account is archived',
    );
  }

  async createInvite(data: {
    accountId: number;
    inviteeUuid: string;
    inviterUuid: string;
    dailyLimit: number | null;
  }): Promise<{ invite: InviteRecord; created: boolean }> {
    const id = await this.db.transaction(async (tx) => {
      const account = await this.lockAccount(tx, data.accountId);
      if (account.archivedAt) throw this.archived();

      const [link] = await tx
        .select({ uuid: starBankUserAccounts.uuid })
        .from(starBankUserAccounts)
        .where(
          and(
            eq(starBankUserAccounts.accountId, data.accountId),
            eq(starBankUserAccounts.uuid, data.inviteeUuid),
          ),
        );
      if (link) {
        throw new ConflictError(
          ApiErrorCode.BANK_ALREADY_MEMBER,
          'That player already uses the account',
        );
      }

      const [existing] = await tx
        .select({
          id: starBankAccountInvites.id,
          status: starBankAccountInvites.status,
          dailyLimit: starBankAccountInvites.dailyLimit,
        })
        .from(starBankAccountInvites)
        .where(
          and(
            eq(starBankAccountInvites.accountId, data.accountId),
            eq(starBankAccountInvites.inviteeUuid, data.inviteeUuid),
          ),
        )
        .for('update');

      if (existing) {
        const reopened = existing.status !== 'pending';
        await tx
          .update(starBankAccountInvites)
          .set({
            inviterUuid: data.inviterUuid,
            dailyLimit: data.dailyLimit,
            status: 'pending',
            ...(reopened ? { createdAt: new Date() } : {}),
            resolvedAt: null,
          })
          .where(eq(starBankAccountInvites.id, existing.id));
        return { id: existing.id, created: reopened };
      }
      const [inserted] = await tx.insert(starBankAccountInvites).values({
        accountId: data.accountId,
        inviteeUuid: data.inviteeUuid,
        inviterUuid: data.inviterUuid,
        dailyLimit: data.dailyLimit,
      });
      return { id: inserted.insertId, created: true };
    });
    const invite = (await this.findInvite(id.id))!;
    return { invite, created: id.created };
  }

  async findInvite(id: number): Promise<InviteRecord | null> {
    const [row] = await this.selectInvites()
      .where(eq(starBankAccountInvites.id, id))
      .limit(1);
    return row ?? null;
  }

  async listPendingFor(inviteeUuid: string): Promise<InviteRecord[]> {
    return await this.selectInvites()
      .where(
        and(
          eq(starBankAccountInvites.inviteeUuid, inviteeUuid),
          eq(starBankAccountInvites.status, 'pending'),
          sql`${starBankAccounts.archivedAt} IS NULL`,
        ),
      )
      .orderBy(asc(starBankAccountInvites.id));
  }

  async listPendingForAccount(accountId: number): Promise<InviteRecord[]> {
    return await this.selectInvites()
      .where(
        and(
          eq(starBankAccountInvites.accountId, accountId),
          eq(starBankAccountInvites.status, 'pending'),
        ),
      )
      .orderBy(asc(starBankAccountInvites.id));
  }

  async accept(id: number, inviteeUuid: string): Promise<InviteRecord> {
    await this.db.transaction(async (tx) => {
      const [locked] = await tx
        .select({
          id: starBankAccountInvites.id,
          accountId: starBankAccountInvites.accountId,
          inviteeUuid: starBankAccountInvites.inviteeUuid,
          status: starBankAccountInvites.status,
          dailyLimit: starBankAccountInvites.dailyLimit,
        })
        .from(starBankAccountInvites)
        .where(eq(starBankAccountInvites.id, id))
        .for('update');
      // Somebody else's invitation is "not found", never "not yours": no hint that it exists.
      if (!locked || locked.inviteeUuid !== inviteeUuid) {
        throw new NotFoundError(
          ApiErrorCode.BANK_INVITE_NOT_FOUND,
          'Invitation not found',
        );
      }
      if (locked.status !== 'pending') {
        throw new ConflictError(
          ApiErrorCode.BANK_INVITE_NOT_PENDING,
          'Invitation is no longer pending',
        );
      }
      const account = await this.lockAccount(tx, locked.accountId);
      if (account.archivedAt) throw this.archived();

      await tx
        .insert(starBankUserAccounts)
        .values({
          uuid: inviteeUuid,
          accountId: locked.accountId,
          role: 'MIEMBRO',
          dailyLimit: locked.dailyLimit,
        })
        // Already linked (cannot happen through createInvite): keep the existing link as is.
        .onDuplicateKeyUpdate({ set: { uuid: inviteeUuid } });
      await tx
        .update(starBankAccountInvites)
        .set({ status: 'accepted', resolvedAt: new Date() })
        .where(eq(starBankAccountInvites.id, id));
    });
    return (await this.findInvite(id))!;
  }

  async decline(id: number, inviteeUuid: string): Promise<InviteRecord> {
    const [result] = await this.db
      .update(starBankAccountInvites)
      .set({ status: 'declined', resolvedAt: new Date() })
      .where(
        and(
          eq(starBankAccountInvites.id, id),
          eq(starBankAccountInvites.inviteeUuid, inviteeUuid),
          eq(starBankAccountInvites.status, 'pending'),
        ),
      );
    if (result.affectedRows !== 1) {
      const current = await this.findInvite(id);
      if (!current || current.inviteeUuid !== inviteeUuid) {
        throw new NotFoundError(
          ApiErrorCode.BANK_INVITE_NOT_FOUND,
          'Invitation not found',
        );
      }
      throw new ConflictError(
        ApiErrorCode.BANK_INVITE_NOT_PENDING,
        'Invitation is no longer pending',
      );
    }
    return (await this.findInvite(id))!;
  }

  async listMembers(accountId: number): Promise<MemberRecord[]> {
    const mainLink = alias(starBankUserAccounts, 'main_link');
    const main = alias(starBankAccounts, 'main_account');
    const members = await this.db
      .select({
        uuid: starBankUserAccounts.uuid,
        name: rotomUsers.username,
        memberAccountId: main.id,
        role: starBankUserAccounts.role,
        dailyLimit: starBankUserAccounts.dailyLimit,
      })
      .from(starBankUserAccounts)
      .innerJoin(rotomUsers, eq(starBankUserAccounts.uuid, rotomUsers.uuid))
      .innerJoin(mainLink, eq(mainLink.uuid, starBankUserAccounts.uuid))
      .innerJoin(
        main,
        and(
          eq(main.id, mainLink.accountId),
          eq(main.type, AccountType.MAIN),
        ),
      )
      .where(eq(starBankUserAccounts.accountId, accountId))
      // The Titular first, then members in the order they joined (no join date is stored).
      .orderBy(asc(starBankUserAccounts.role), asc(rotomUsers.username));

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const spent =
      members.length === 0
        ? []
        : await this.db
            .select({
              actorUuid: starBankTransactions.actorUuid,
              total: sql<string>`COALESCE(SUM(${starBankTransactions.amount}), 0)`,
            })
            .from(starBankTransactions)
            .where(
              and(
                eq(starBankTransactions.fromAccountId, accountId),
                inArray(
                  starBankTransactions.actorUuid,
                  members.map((m) => m.uuid),
                ),
                gte(starBankTransactions.date, startOfDay),
              ),
            )
            .groupBy(starBankTransactions.actorUuid);
    const spentBy = new Map(spent.map((r) => [r.actorUuid, Number(r.total)]));
    return members.map((m) => ({
      ...m,
      role: m.role as AccountRole,
      spentToday: spentBy.get(m.uuid) ?? 0,
    }));
  }

  async roleOf(accountId: number, uuid: string): Promise<AccountRole | null> {
    const [row] = await this.db
      .select({ role: starBankUserAccounts.role })
      .from(starBankUserAccounts)
      .where(
        and(
          eq(starBankUserAccounts.accountId, accountId),
          eq(starBankUserAccounts.uuid, uuid),
        ),
      );
    return row ? (row.role as AccountRole) : null;
  }

  async setLimit(
    accountId: number,
    memberUuid: string,
    dailyLimit: number | null,
  ): Promise<boolean> {
    return await this.db.transaction(async (tx: DrizzleTx) => {
      await this.lockAccount(tx, accountId);
      const [result] = await tx
        .update(starBankUserAccounts)
        .set({ dailyLimit })
        .where(
          and(
            eq(starBankUserAccounts.accountId, accountId),
            eq(starBankUserAccounts.uuid, memberUuid),
            eq(starBankUserAccounts.role, 'MIEMBRO'),
          ),
        );
      return result.affectedRows === 1;
    });
  }

  async remove(accountId: number, memberUuid: string): Promise<boolean> {
    return await this.db.transaction(async (tx: DrizzleTx) => {
      await this.lockAccount(tx, accountId);
      const [result] = await tx
        .delete(starBankUserAccounts)
        .where(
          and(
            eq(starBankUserAccounts.accountId, accountId),
            eq(starBankUserAccounts.uuid, memberUuid),
            eq(starBankUserAccounts.role, 'MIEMBRO'),
          ),
        );
      return result.affectedRows === 1;
    });
  }
}
