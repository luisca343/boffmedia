import { HttpException, Injectable, Inject } from '@nestjs/common';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { MySql2Database } from 'drizzle-orm/mysql2';
import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import { and, asc, count, eq, inArray, isNull, like, ne } from 'drizzle-orm';
import { RowDataPacket } from 'mysql2';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import {
  StarBankAccount as DbStarBankAccount,
  starBankAccounts,
  starBankUserAccounts,
} from '@/_db/schema/SmartRotomStarBank';
import { BaseRepositoryImpl } from '@api/_utils/repositories/base-repository';
import { StarBankAccount } from '../entities/starbank-account.entity';
import { AccountType } from '../enums/account-type.enum';
import { Logger } from 'nestjs-pino';
import {
  CreateAccountData,
  IStarbankAccountRepository,
  RecipientMatch,
} from './interfaces/starbank-account.repository';

@Injectable()
export class StarbankAccountRepository
  extends BaseRepositoryImpl<
    StarBankAccount,
    CreateAccountData,
    Partial<CreateAccountData>
  >
  implements IStarbankAccountRepository
{
  constructor(
    private readonly logger: Logger,
    @Inject(DRIZZLE) db: MySql2Database<Record<string, never>>,
  ) {
    super(db, starBankAccounts);
  }

  // ==================== BASE REPOSITORY IMPLEMENTATION ====================

  async create(accountData: CreateAccountData): Promise<StarBankAccount> {
    const result = await this.createAccount(accountData);
    if (!result.success || !result.accountId) {
      throw new Error(result.message || 'Failed to create account');
    }

    const account = await this.findById(result.accountId);
    if (!account) {
      throw new Error('Account created but not found');
    }

    return account;
  }

  async update(
    id: number,
    updateData: Partial<CreateAccountData>,
  ): Promise<StarBankAccount> {
    await this.db
      .update(starBankAccounts)
      .set({
        ...updateData,
      } as DbStarBankAccount)
      .where(eq(starBankAccounts.id, id));

    return this.findById(id) as Promise<StarBankAccount>;
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.db
      .delete(starBankAccounts)
      .where(eq(starBankAccounts.id, id));
    return result[0].affectedRows > 0;
  }

  async findById(id: number): Promise<StarBankAccount | null> {
    return this.findAccountById(id);
  }

  async findAll(): Promise<StarBankAccount[]> {
    return this.findAllAccounts();
  }

  async exists(id: number): Promise<boolean> {
    return this.checkAccountExists(id);
  }

  // ==================== ACCOUNT REPOSITORY IMPLEMENTATION ====================

  async findByUuid(uuid: string): Promise<StarBankAccount[]> {
    return this.findUserAccounts(uuid);
  }

  async findByType(type: AccountType): Promise<StarBankAccount[]> {
    try {
      const result = await this.db
        .select({
          id: starBankAccounts.id,
          balance: starBankAccounts.balance,
          name: starBankAccounts.name,
          type: starBankAccounts.type,
          image: starBankAccounts.image,
        })
        .from(starBankAccounts)
        .where(eq(starBankAccounts.type, type));

      return result.map(this.mapToEntity);
    } catch (error: any) {
      this.logger.error(`Failed to find accounts by type ${type}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find accounts by type: ${error.message}`);
    }
  }

  /**
   * Who owns an account — its TITULAR — or null for a house account, which has no owner by
   * design. A Miembro of a shared account is not its owner: every "only the owner may" check
   * (rename, archive, invite, limits, who a request names) goes through here, so it is the one
   * place that keeps Miembros out of them.
   */
  async findAccountOwnerUuid(accountId: number): Promise<string | null> {
    try {
      const result = await this.db
        .select({ uuid: starBankUserAccounts.uuid })
        .from(starBankUserAccounts)
        .where(
          and(
            eq(starBankUserAccounts.accountId, accountId),
            eq(starBankUserAccounts.role, 'TITULAR'),
          ),
        );

      return result.length > 0 ? result[0].uuid : null;
    } catch (error: any) {
      this.logger.error(
        `Failed to find the owner of account ${accountId}:`,
        error,
      );
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find account owner: ${error.message}`);
    }
  }

  // Deliberately narrow: name and image only. Balance moves through the ledger and nowhere
  // else, and `type` is not something an edit form gets to change.
  async updateAccountDetails(
    accountId: number,
    details: { name?: string; image?: string },
  ): Promise<void> {
    const changes: Partial<DbStarBankAccount> = {};
    if (details.name !== undefined) changes.name = details.name;
    if (details.image !== undefined) changes.image = details.image;
    if (Object.keys(changes).length === 0) return;

    try {
      const [current] = await this.db
        .select({ archivedAt: starBankAccounts.archivedAt })
        .from(starBankAccounts)
        .where(eq(starBankAccounts.id, accountId));
      if (current?.archivedAt) {
        throw new ConflictError(
          ApiErrorCode.BANK_ACCOUNT_ARCHIVED,
          'An archived account cannot be edited',
        );
      }
      await this.db
        .update(starBankAccounts)
        .set(changes as DbStarBankAccount)
        .where(eq(starBankAccounts.id, accountId))
        .execute();
    } catch (error: any) {
      // The per-owner unique rule (name_scope, type, name) is the guarantee; the form
      // only shows its message.
      if (this.isDuplicateEntry(error)) throw this.nameTaken();
      if (error instanceof ConflictError) throw error;
      this.logger.error(`Failed to update account ${accountId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to update account: ${error.message}`);
    }
  }

  async findHouseAccount(
    type: AccountType,
    name: string,
  ): Promise<StarBankAccount | null> {
    try {
      const result = await this.db
        .select({
          id: starBankAccounts.id,
          balance: starBankAccounts.balance,
          name: starBankAccounts.name,
          type: starBankAccounts.type,
          image: starBankAccounts.image,
        })
        .from(starBankAccounts)
        .where(
          and(eq(starBankAccounts.type, type), eq(starBankAccounts.name, name)),
        );

      return result.length > 0 ? this.mapToEntity(result[0]) : null;
    } catch (error: any) {
      this.logger.error(`Failed to find house account ${type}/${name}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find house account: ${error.message}`);
    }
  }

  // Not `create()`: that always links the new account to a player uuid in
  // rotom_starbank_user_accounts, and a house account has no owner.
  async createOwnerlessAccount(
    name: string,
    type: AccountType,
  ): Promise<number> {
    const result = await this.db
      .insert(starBankAccounts)
      .values({ name, balance: 0, type })
      .execute();
    return result[0].insertId;
  }

  async findUserMainAccount(
    uuid: string,
  ): Promise<{ id: number; balance: number } | null> {
    try {
      const result = await this.db
        .select({
          id: starBankAccounts.id,
          balance: starBankAccounts.balance,
        })
        .from(starBankAccounts)
        .innerJoin(
          starBankUserAccounts,
          eq(starBankAccounts.id, starBankUserAccounts.accountId),
        )
        .where(
          and(
            eq(starBankUserAccounts.uuid, uuid),
            eq(starBankAccounts.type, AccountType.MAIN),
          ),
        )
        .execute();

      return result.length > 0
        ? (result[0] as { id: number; balance: number })
        : null;
    } catch (error: any) {
      this.logger.error(`Failed to find main account for ${uuid}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find main account: ${error.message}`);
    }
  }

  /**
   * The MAIN accounts of the given players («Conectados ahora»), same rules as
   * `searchRecipients`: never the caller, never a house or secondary account. The uuid is
   * returned for the caller to map to presence and then drop; it must not reach the client.
   */
  async findRecipientsByUuids(
    uuids: string[],
    excludeUuid: string,
    limit: number,
  ): Promise<RecipientMatch[]> {
    if (uuids.length === 0) return [];
    try {
      return await this.db
        .select({
          uuid: rotomUsers.uuid,
          name: rotomUsers.username,
          accountId: starBankAccounts.id,
          lastSeenAt: rotomUsers.lastSeenAt,
        })
        .from(rotomUsers)
        .innerJoin(
          starBankUserAccounts,
          eq(starBankUserAccounts.uuid, rotomUsers.uuid),
        )
        .innerJoin(
          starBankAccounts,
          eq(starBankAccounts.id, starBankUserAccounts.accountId),
        )
        .where(
          and(
            eq(starBankAccounts.type, AccountType.MAIN),
            ne(rotomUsers.uuid, excludeUuid),
            inArray(rotomUsers.uuid, uuids),
          ),
        )
        .orderBy(asc(rotomUsers.username))
        .limit(limit)
        .execute();
    } catch (error: any) {
      this.logger.error('Failed to list online recipients:', error);
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to list online recipients: ${error.message}`);
    }
  }

  /**
   * Players whose name starts with `query`, for the send-money picker. Only MAIN accounts
   * qualify (a payment lands on the main account), so house and secondary accounts can never
   * match. The uuid is returned for the caller to map to presence and then drop; it must not
   * reach the client.
   */
  async searchRecipients(
    query: string,
    excludeUuid: string,
    limit: number = 10,
  ): Promise<RecipientMatch[]> {
    // `%`, `_` and the escape character itself would otherwise act as wildcards.
    const escaped = query.replace(/[\\%_]/g, (c) => `\\${c}`);
    try {
      return await this.db
        .select({
          uuid: rotomUsers.uuid,
          name: rotomUsers.username,
          accountId: starBankAccounts.id,
          lastSeenAt: rotomUsers.lastSeenAt,
        })
        .from(rotomUsers)
        .innerJoin(
          starBankUserAccounts,
          eq(starBankUserAccounts.uuid, rotomUsers.uuid),
        )
        .innerJoin(
          starBankAccounts,
          eq(starBankAccounts.id, starBankUserAccounts.accountId),
        )
        .where(
          and(
            eq(starBankAccounts.type, AccountType.MAIN),
            ne(rotomUsers.uuid, excludeUuid),
            like(rotomUsers.username, `${escaped}%`),
          ),
        )
        .orderBy(asc(rotomUsers.username))
        .limit(limit)
        .execute();
    } catch (error: any) {
      this.logger.error('Failed to search recipients:', error);
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to search recipients: ${error.message}`);
    }
  }

  /**
   * Archives a SECONDARY account in ONE transaction: both account rows are locked (in id order,
   * the order every transfer locks in, so this cannot deadlock against one), `sweep` moves the
   * whole balance to MAIN on this same transaction, and `archived_at` is set. If any step throws,
   * nothing is kept. `sweep` is not called for an empty account. A second call finds the account
   * already archived and is refused with BANK_ACCOUNT_ARCHIVED.
   */
  async archiveSecondary(
    accountId: number,
    mainAccountId: number,
    sweep: (
      tx: DrizzleTx,
      account: { balance: number; name: string },
    ) => Promise<void>,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const lock = async (id: number) => {
        const [row] = await tx
          .select({
            id: starBankAccounts.id,
            name: starBankAccounts.name,
            balance: starBankAccounts.balance,
            type: starBankAccounts.type,
            archivedAt: starBankAccounts.archivedAt,
          })
          .from(starBankAccounts)
          .where(eq(starBankAccounts.id, id))
          .for('update');
        return row;
      };
      const first = await lock(Math.min(accountId, mainAccountId));
      const second = await lock(Math.max(accountId, mainAccountId));
      const account = first?.id === accountId ? first : second;

      if (!account) {
        throw new NotFoundError(
          ApiErrorCode.BANK_SOURCE_ACCOUNT_NOT_FOUND,
          `Account ${accountId} does not exist`,
        );
      }
      if (account.type !== AccountType.SECONDARY) {
        throw new ForbiddenError(
          ApiErrorCode.BANK_ACCOUNT_NOT_ARCHIVABLE,
          'Only secondary accounts can be archived',
        );
      }
      if (account.archivedAt) {
        throw new ConflictError(
          ApiErrorCode.BANK_ACCOUNT_ARCHIVED,
          'Account is already archived',
        );
      }
      if (account.balance > 0) {
        await sweep(tx, { balance: account.balance, name: account.name });
      }
      await tx
        .update(starBankAccounts)
        .set({ archivedAt: new Date() })
        .where(eq(starBankAccounts.id, accountId));
    });
  }

  async updateBalance(accountId: number, newBalance: number): Promise<boolean> {
    try {
      await this.db
        .update(starBankAccounts)
        .set({ balance: newBalance } as DbStarBankAccount)
        .where(eq(starBankAccounts.id, accountId))
        .execute();

      return true;
    } catch (error: any) {
      this.logger.error(
        `Failed to update balance for account ${accountId}:`,
        error,
      );
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to update account balance: ${error.message}`);
    }
  }

  async getUserBalance(uuid: string): Promise<number> {
    try {
      const accounts = await this.findUserAccounts(uuid);
      if (accounts.length === 0) return 0;

      // Return main account balance or first account balance
      const mainAccount = accounts.find((acc) => acc.type === AccountType.MAIN);
      return mainAccount ? mainAccount.balance : accounts[0].balance;
    } catch (error: any) {
      this.logger.error(`Failed to get balance for user ${uuid}:`, error);
      return 0;
    }
  }

  async checkAccountExists(accountId: number): Promise<boolean> {
    try {
      const account = await this.findAccountById(accountId);
      return !!account;
    } catch (error: any) {
      this.logger.error(
        `Failed to check if account ${accountId} exists:`,
        error,
      );
      return false;
    }
  }

  // ==================== PRIVATE HELPER METHODS ====================

  private mapToEntity(dbResult: any): StarBankAccount {
    return {
      id: dbResult.id,
      name: dbResult.name,
      balance: dbResult.balance,
      type: dbResult.type as AccountType,
      uuid: dbResult.uuid,
      image: dbResult.image,
    };
  }

  private async createAccount(
    accountData: CreateAccountData,
  ): Promise<{ success: boolean; accountId?: number; message?: string }> {
    try {
      // One transaction: an account without its owner link would be invisible to
      // everyone and would hold its name for nobody.
      const accountId = await this.db.transaction(async (tx) => {
        const result = (await tx
          .insert(starBankAccounts)
          .values({
            name: accountData.name,
            balance: accountData.initialBalance || 0,
            type: accountData.type || AccountType.SECONDARY,
            image: accountData.image,
            // Scopes the name-uniqueness rule to this owner (house accounts keep '').
            nameScope: accountData.uuid,
          } as DbStarBankAccount)
          .execute()) as RowDataPacket[];
        const insertedId = result[0].insertId;

        // Link account to user
        await tx
          .insert(starBankUserAccounts)
          .values({
            uuid: accountData.uuid,
            accountId: insertedId,
          })
          .execute();
        return insertedId;
      });

      return { success: true, accountId };
    } catch (error: any) {
      if (this.isDuplicateEntry(error)) throw this.nameTaken();
      this.logger.error('Failed to create account:', error);
      return {
        success: false,
        message: `Account creation failed: ${error.message}`,
      };
    }
  }

  private mysqlErrorCode(error: unknown): string | undefined {
    const failure = error as {
      code?: string;
      cause?: { code?: string };
    } | null;
    return failure?.cause?.code ?? failure?.code;
  }

  private isDuplicateEntry(error: unknown): boolean {
    return this.mysqlErrorCode(error) === 'ER_DUP_ENTRY';
  }

  private nameTaken(): ConflictError {
    return new ConflictError(
      ApiErrorCode.BANK_ACCOUNT_NAME_TAKEN,
      'The player already has an account with that name',
    );
  }

  private async findAccountById(
    accountId: number,
  ): Promise<StarBankAccount | null> {
    try {
      const result = await this.db
        .select({
          id: starBankAccounts.id,
          balance: starBankAccounts.balance,
          name: starBankAccounts.name,
          type: starBankAccounts.type,
          uuid: starBankUserAccounts.uuid,
        })
        .from(starBankAccounts)
        // Only the Titular's link: a shared account has several, and `uuid` is "the owner".
        .leftJoin(
          starBankUserAccounts,
          and(
            eq(starBankAccounts.id, starBankUserAccounts.accountId),
            eq(starBankUserAccounts.role, 'TITULAR'),
          ),
        )
        .where(eq(starBankAccounts.id, accountId))
        .execute();

      return result.length > 0 ? this.mapToEntity(result[0]) : null;
    } catch (error: any) {
      this.logger.error(`Failed to find account ${accountId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find account: ${error.message}`);
    }
  }

  private async findUserAccounts(uuid: string): Promise<StarBankAccount[]> {
    try {
      const result = await this.db
        .select({
          id: starBankAccounts.id,
          balance: starBankAccounts.balance,
          name: starBankAccounts.name,
          type: starBankAccounts.type,
          image: starBankAccounts.image,
          role: starBankUserAccounts.role,
          dailyLimit: starBankUserAccounts.dailyLimit,
          ownerName: rotomUsers.username,
        })
        .from(starBankAccounts)
        .innerJoin(
          starBankUserAccounts,
          eq(starBankAccounts.id, starBankUserAccounts.accountId),
        )
        // name_scope is the Titular's uuid for player accounts; a house account has no link
        // here at all, so the inner join above already excludes it.
        .leftJoin(rotomUsers, eq(rotomUsers.uuid, starBankAccounts.nameScope))
        .where(
          and(
            eq(starBankUserAccounts.uuid, uuid),
            isNull(starBankAccounts.archivedAt),
          ),
        )
        .execute();

      // How many players use each account (1 = not shared). One grouped read for the list.
      const ids = result.map((row) => row.id);
      const counts = ids.length
        ? await this.db
            .select({
              accountId: starBankUserAccounts.accountId,
              members: count(),
            })
            .from(starBankUserAccounts)
            .where(inArray(starBankUserAccounts.accountId, ids))
            .groupBy(starBankUserAccounts.accountId)
        : [];
      const memberCount = new Map(
        counts.map((row) => [row.accountId, Number(row.members)]),
      );

      return result.map((row) => ({
        ...this.mapToEntity(row),
        role: row.role,
        dailyLimit: row.dailyLimit ?? null,
        memberCount: memberCount.get(row.id) ?? 1,
        ownerName: row.ownerName ?? undefined,
      }));
    } catch (error: any) {
      this.logger.error(`Failed to find accounts for ${uuid}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find user accounts: ${error.message}`);
    }
  }

  private async findAllAccounts(): Promise<StarBankAccount[]> {
    try {
      const result = await this.db
        .selectDistinct({
          id: starBankAccounts.id,
          balance: starBankAccounts.balance,
          name: starBankAccounts.name,
          type: starBankAccounts.type,
        })
        .from(starBankAccounts)
        .where(isNull(starBankAccounts.archivedAt))
        .execute();

      return result.map(this.mapToEntity);
    } catch (error: any) {
      this.logger.error('Failed to find all accounts:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find all accounts: ${error.message}`);
    }
  }
}
