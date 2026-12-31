import { VEHICLES_ACCOUNT } from '../house-accounts';
import {
  type Charge,
  type Refund,
  type Lookup,
  CanonicalRefundConflict,
  vehicleTransfer,
} from '../vehicle-contract';
import {
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpException, Injectable, Inject } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { ConflictError, ForbiddenError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import { MySql2Database } from 'drizzle-orm/mysql2';
import {
  and,
  eq,
  gte,
  inArray,
  like,
  lt,
  or,
  desc,
  sql,
  type SQL,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import {
  starBankAccounts,
  starBankTransactions,
  starBankShopReceipts,
  starBankVehicleReceipts as vehicles,
  starBankUserAccounts,
} from '@/_db/schema/SmartRotomStarBank';
import { boffMediaUsers } from '@/_db/schema/BoffMedia';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import { StarBankTransaction } from '../entities/starbank-transaction.entity';
import { AccountType } from '../enums/account-type.enum';
import { TransactionType } from '../enums/transaction-type.enum';
import { Logger } from 'nestjs-pino';
import {
  CreateTransactionData,
  HistoryRange,
  IStarbankTransactionRepository,
} from './interfaces/starbank-transaction.repository';

@Injectable()
export class StarbankTransactionRepository implements IStarbankTransactionRepository {
  constructor(
    private readonly logger: Logger,

    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  /**
   * The SYSTEM account's id, resolved inside the caller's transaction so a mint and the lock it
   * takes stay in one atomic unit. Seeded by `pnpm run seed:house-accounts`; a missing row means
   * that seed has not run, and failing is better than writing an FK-violating ledger row.
   */
  private async systemAccountId(
    tx: Pick<MySql2Database<Record<string, never>>, 'select'>,
  ): Promise<number> {
    const rows = await tx
      .select({ id: starBankAccounts.id })
      .from(starBankAccounts)
      .where(eq(starBankAccounts.type, AccountType.SYSTEM))
      .limit(2);
    if (rows.length !== 1) {
      throw new Error('StarBank requires exactly one SYSTEM account.');
    }
    return rows[0].id;
  }

  private async lockAccounts(
    tx: Pick<MySql2Database<Record<string, never>>, 'select'>,
    firstId: number,
    secondId: number,
  ) {
    const lock = async (id: number) => {
      const [account] = await tx
        .select({
          id: starBankAccounts.id,
          balance: starBankAccounts.balance,
          type: starBankAccounts.type,
          archivedAt: starBankAccounts.archivedAt,
        })
        .from(starBankAccounts)
        .where(eq(starBankAccounts.id, id))
        .for('update');
      return account;
    };
    // Separate primary-key lookups make lock order independent of query plans.
    const low = await lock(Math.min(firstId, secondId));
    const high = await lock(Math.max(firstId, secondId));
    return firstId < secondId ? [low, high] : [high, low];
  }

  /**
   * The shared-account gate, run on the transaction that already holds the source account's row
   * lock (every transfer out of it serialises on that lock, so two payments by one Miembro cannot
   * both read the same "spent today"). The actor must still be linked to `from` (a removed
   * Miembro is refused here even if the service's earlier read let them through). A TITULAR has
   * no limit. A MIEMBRO may move out at most `daily_limit` per day from this account. A NULL
   * limit on a MIEMBRO means "Sin límite" and skips the sum: it is only ever written by the
   * Titular (invite with dailyLimit null, or PATCH with null), never by a default or a fallback. "Today" starts at the server's
   * local midnight. The day's rows are read with a locking read, so the sum is the latest
   * committed state even when the caller's transaction already holds a snapshot.
   */
  private async assertActorMayMove(
    tx: Pick<MySql2Database<Record<string, never>>, 'select'>,
    fromId: number,
    actorUuid: string,
    amount: number,
  ): Promise<void> {
    const [link] = await tx
      .select({
        role: starBankUserAccounts.role,
        dailyLimit: starBankUserAccounts.dailyLimit,
      })
      .from(starBankUserAccounts)
      .where(
        and(
          eq(starBankUserAccounts.accountId, fromId),
          eq(starBankUserAccounts.uuid, actorUuid),
        ),
      )
      .for('update');
    if (!link) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_ACCOUNT_NOT_OWNED,
        'The actor is not linked to the source account',
      );
    }
    if (link.role !== 'MIEMBRO') return;
    // An explicit NULL on a MIEMBRO link is "Sin límite": only the Titular can write it (invite or
    // PATCH with null), so there is nothing to sum.
    if (link.dailyLimit === null) return;

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const today = await tx
      .select({ amount: starBankTransactions.amount })
      .from(starBankTransactions)
      .where(
        and(
          eq(starBankTransactions.fromAccountId, fromId),
          eq(starBankTransactions.actorUuid, actorUuid),
          gte(starBankTransactions.date, startOfDay),
        ),
      )
      .for('update');
    const spent = today.reduce((sum, row) => sum + row.amount, 0);
    if (spent + amount > link.dailyLimit) {
      throw new ConflictError(
        ApiErrorCode.BANK_DAILY_LIMIT_EXCEEDED,
        'The daily limit on this shared account would be exceeded',
      );
    }
  }

  private async findReplay(
    tx: Pick<MySql2Database<Record<string, never>>, 'select'>,
    data: CreateTransactionData,
  ) {
    if (!data.idempotencyKey) return undefined;
    const [existing] = await tx
      .select({
        id: starBankTransactions.id,
        to: starBankTransactions.toAccountId,
        amount: starBankTransactions.amount,
        reason: starBankTransactions.reason,
        type: starBankTransactions.type,
        actorUuid: starBankTransactions.actorUuid,
      })
      .from(starBankTransactions)
      .where(
        and(
          eq(starBankTransactions.fromAccountId, data.from),
          eq(starBankTransactions.idempotencyKey, data.idempotencyKey),
        ),
      )
      .limit(1);
    if (!existing) return undefined;
    // The ledger row itself preserves the canonical operation, including
    // transactions created before payload comparisons were enforced.
    // The same key from a different person is a different operation, not a retry.
    if (
      this.operationFingerprint(existing) !== this.operationFingerprint(data) ||
      (existing.actorUuid ?? null) !== (data.actorUuid ?? null)
    ) {
      throw new ConflictError(
        'BANK_IDEMPOTENCY_CONFLICT',
        'Idempotency key belongs to a different operation',
      );
    }
    return { success: true, transactionId: existing.id };
  }

  private operationFingerprint(
    data: Pick<CreateTransactionData, 'to' | 'amount' | 'reason'> & {
      type: string;
    },
  ): string {
    return createHash('sha256')
      .update(JSON.stringify([data.to, data.amount, data.type, data.reason]))
      .digest('hex');
  }

  private async retryDeadlocks<T>(operation: () => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await operation();
      } catch (error) {
        const code = this.mysqlErrorCode(error);
        if (
          attempt === 3 ||
          (code !== 'ER_LOCK_DEADLOCK' && code !== 'ER_LOCK_WAIT_TIMEOUT')
        ) {
          throw error;
        }
        await delay(attempt * 25);
      }
    }
  }

  private mysqlErrorCode(error: unknown): string | undefined {
    const failure = error as {
      code?: string;
      cause?: { code?: string };
    } | null;
    return failure?.cause?.code ?? failure?.code;
  }

  /**
   * The ledger write of `create`, run on a transaction the caller already opened. `replayed`
   * is true only when an idempotency key matched an existing ledger row.
   */
  private async createLocked(
    tx: Parameters<
      Parameters<MySql2Database<Record<string, never>>['transaction']>[0]
    >[0],
    transactionData: CreateTransactionData,
  ): Promise<{
    success: boolean;
    message?: string;
    transactionId?: number;
    replayed?: boolean;
  }> {
    const { from: fromId, to: toId, amount, idempotencyKey } = transactionData;

    const [fromAccount, toAccount] = await this.lockAccounts(tx, fromId, toId);
    const replay = await this.findReplay(tx, transactionData);
    if (replay) return { ...replay, replayed: true };

    if (!fromAccount) {
      return { success: false, message: 'Source account not found' };
    }
    if (!toAccount) {
      return { success: false, message: 'Destination account not found' };
    }
    // An archived account has been swept and closed: nothing may land on it. Read under the
    // same row lock the archive takes, so a transfer cannot slip in after the sweep.
    if (toAccount.archivedAt) {
      throw new ConflictError(
        ApiErrorCode.BANK_ACCOUNT_ARCHIVED,
        'Destination account is archived',
      );
    }
    // A person-initiated move out of the account: link + daily limit, under the same row lock
    // (after the replay lookup, so a replay returns the original row without re-checking).
    if (transactionData.actorUuid) {
      await this.assertActorMayMove(
        tx,
        fromId,
        transactionData.actorUuid,
        amount,
      );
    }
    if (
      !Number.isSafeInteger(fromAccount.balance) ||
      !Number.isSafeInteger(toAccount.balance)
    ) {
      return {
        success: false,
        message: 'Balance exceeds the supported range',
      };
    }
    // SYSTEM is where money is minted from, so it is the one account that may go
    // negative: its balance is the negative of all money in circulation.
    if (
      fromAccount.type !== AccountType.SYSTEM &&
      (fromAccount.balance ?? 0) < amount
    ) {
      return { success: false, message: 'Insufficient balance' };
    }

    const fromBalance = (fromAccount.balance ?? 0) - amount;
    const toBalance = (toAccount.balance ?? 0) + amount;

    if (
      !Number.isSafeInteger(fromBalance) ||
      !Number.isSafeInteger(toBalance)
    ) {
      return {
        success: false,
        message: 'Balance exceeds the supported range',
      };
    }

    await tx
      .update(starBankAccounts)
      .set({ balance: fromBalance })
      .where(eq(starBankAccounts.id, fromId));
    await tx
      .update(starBankAccounts)
      .set({ balance: toBalance })
      .where(eq(starBankAccounts.id, toId));

    const inserted = await tx
      .insert(starBankTransactions)
      .values({
        fromAccountId: fromId,
        toAccountId: toId,
        amount,
        fromBalance,
        toBalance,
        reason: transactionData.reason,
        type: transactionData.type,
        date: new Date(),
        idempotencyKey: idempotencyKey ?? null,
        actorUuid: transactionData.actorUuid ?? null,
      })
      .execute();

    return { success: true, transactionId: inserted[0].insertId };
  }

  private async vehicleAccount(
    tx: Pick<MySql2Database<Record<string, never>>, 'select'>,
  ) {
    const rows = await tx
      .select()
      .from(starBankAccounts)
      .where(
        and(
          eq(starBankAccounts.type, VEHICLES_ACCOUNT.type),
          eq(starBankAccounts.name, VEHICLES_ACCOUNT.name),
        ),
      )
      .limit(2);
    const account = rows[0];
    if (
      rows.length !== 1 ||
      account.archivedAt ||
      account.nameScope !== '' ||
      account.name !== VEHICLES_ACCOUNT.name
    )
      throw new ServiceUnavailableException();
    const owners = await tx
      .select({ id: starBankUserAccounts.accountId })
      .from(starBankUserAccounts)
      .where(eq(starBankUserAccounts.accountId, account.id))
      .limit(1);
    if (owners.length) throw new ServiceUnavailableException();
    return account.id;
  }

  async vehicleReady(server: string) {
    await this.vehicleAccount(this.db);
    await this.db.select({ id: vehicles.operationId }).from(vehicles).limit(1);
    return { server, ready: true };
  }

  private async vehicleReceipt(tx: DrizzleTx, lookup: Lookup) {
    const [row] = await tx
      .select()
      .from(vehicles)
      .where(
        and(
          eq(vehicles.operationId, lookup.operationId),
          eq(vehicles.server, lookup.server),
        ),
      );
    if (!row?.decision || !row.playerAccount) throw new NotFoundException();
    const [account] = await tx
      .select({ balance: starBankAccounts.balance })
      .from(starBankAccounts)
      .where(eq(starBankAccounts.id, row.playerAccount));
    if (
      !account ||
      !Number.isSafeInteger(account.balance) ||
      account.balance < 0
    )
      throw new ServiceUnavailableException();
    const request = JSON.parse(row.payload) as Charge | Refund;
    const result = {
      ...request,
      decision: row.decision,
      transactionId: row.transactionId,
      decidedAt: row.decidedAt,
      balance: account.balance,
    };
    if (!row.originalOperationId) return result;
    const [original] = await tx
      .select()
      .from(vehicles)
      .where(
        and(
          eq(vehicles.operationId, row.originalOperationId),
          eq(vehicles.server, row.server),
        ),
      );
    if (original?.decision !== 'accepted' || !original.chargeOrderId)
      throw new ServiceUnavailableException();
    const { uuid, orderId, amount } = JSON.parse(original.payload) as Charge;
    return { ...result, uuid, orderId, amount };
  }

  lookupVehicle(lookup: Lookup) {
    return this.db.transaction((tx) => this.vehicleReceipt(tx, lookup));
  }

  settleVehicle(request: Charge | Refund) {
    const { operationId, server } = request;
    const originalId =
      'originalOperationId' in request ? request.originalOperationId : null;
    const chargeOrderId = 'orderId' in request ? request.orderId : null;
    const payload = JSON.stringify(request); // vehicleRequest already fixed the field order
    const fingerprint = createHash('sha256').update(payload).digest('hex');
    return this.retryDeadlocks(() =>
      this.db.transaction(
        async (tx) => {
          await tx
            .insert(vehicles)
            .values({
              operationId,
              server,
              fingerprint,
              payload,
              chargeOrderId,
              originalOperationId: originalId,
            })
            .onDuplicateKeyUpdate({
              set: { operationId: sql`${vehicles.operationId}` },
            });
          const [row] = await tx
            .select()
            .from(vehicles)
            .where(eq(vehicles.operationId, operationId))
            .for('update');
          if (!row && originalId) {
            const [canonical] = await tx
              .select()
              .from(vehicles)
              .where(
                and(
                  eq(vehicles.originalOperationId, originalId),
                  eq(vehicles.server, server),
                ),
              )
              .for('update');
            if (canonical)
              throw new CanonicalRefundConflict(canonical.operationId);
          }
          if (!row || row.server !== server || row.fingerprint !== fingerprint)
            throw new ConflictException(
              'Vehicle operation or order already used',
            );
          let charge: Charge;
          let player: number;
          let service: number;
          if (originalId) {
            const [original] = await tx
              .select()
              .from(vehicles)
              .where(
                and(
                  eq(vehicles.operationId, originalId),
                  eq(vehicles.server, server),
                ),
              )
              .for('update');
            if (
              !original?.chargeOrderId ||
              original.decision !== 'accepted' ||
              !original.transactionId ||
              !original.playerAccount ||
              !original.serviceAccount
            )
              throw new ConflictException('No accepted charge');
            charge = JSON.parse(original.payload) as Charge;
            player = original.playerAccount;
            service = original.serviceAccount;
          } else {
            charge = request as Charge;
            if (row.playerAccount && row.serviceAccount) {
              player = row.playerAccount;
              service = row.serviceAccount;
            } else {
              const mains = await tx
                .select({ id: starBankAccounts.id })
                .from(starBankAccounts)
                .innerJoin(
                  starBankUserAccounts,
                  eq(starBankUserAccounts.accountId, starBankAccounts.id),
                )
                .where(
                  and(
                    eq(starBankUserAccounts.uuid, charge.uuid),
                    eq(starBankUserAccounts.role, 'TITULAR'),
                    eq(starBankAccounts.type, AccountType.MAIN),
                  ),
                )
                .limit(2);
              if (mains.length !== 1) throw new ServiceUnavailableException();
              player = mains[0].id;
              service = await this.vehicleAccount(tx);
            }
          }
          const [user, house] = await this.lockAccounts(tx, player, service);
          if (
            !user ||
            !house ||
            player === service ||
            !Number.isSafeInteger(user.balance)
          )
            throw new ServiceUnavailableException();
          // Replays read the locked balance, never a pre-lock repeatable-read snapshot.
          if (!row.decision || row.decision === 'pending') {
            if (
              house.archivedAt ||
              user.archivedAt ||
              house.type !== AccountType.SERVICE ||
              service !== (await this.vehicleAccount(tx))
            )
              throw new ServiceUnavailableException();
            const result = await this.createLocked(tx, {
              from: originalId ? service : player,
              to: originalId ? player : service,
              ...vehicleTransfer(charge, !!originalId),
            });
            if (!result.success && result.message !== 'Insufficient balance')
              throw new ServiceUnavailableException();
            const decision = result.success
              ? 'accepted'
              : originalId
                ? 'pending'
                : 'rejected';
            await tx
              .update(vehicles)
              .set({
                playerAccount: player,
                serviceAccount: service,
                decision,
                transactionId: result.transactionId ?? null,
                decidedAt: decision === 'pending' ? null : Date.now(),
              })
              .where(eq(vehicles.operationId, operationId));
          }
          const [fresh] = await tx
            .select({ balance: starBankAccounts.balance })
            .from(starBankAccounts)
            .where(eq(starBankAccounts.id, player))
            .for('update');
          return {
            ...(await this.vehicleReceipt(tx, request)),
            balance: fresh.balance,
          };
        },
        { isolationLevel: 'read committed' },
      ),
    );
  }

  async settleShop(
    operationId: string,
    accountId: number,
    data: CreateTransactionData,
    details: (string | number)[],
  ) {
    const receipts = starBankShopReceipts;
    const fingerprint = createHash('sha256')
      .update(
        JSON.stringify([
          data.from,
          data.to,
          data.type,
          data.amount,
          ...details,
        ]),
      )
      .digest('hex');
    return this.retryDeadlocks(() =>
      this.db.transaction(async (tx) => {
        // Acquire the operation lock before touching either account. Concurrent
        // attempts wait for the same decision, even if the first was declined.
        await tx
          .insert(receipts)
          .values({ operationId, fingerprint })
          .onDuplicateKeyUpdate({
            set: { operationId: sql`${receipts.operationId}` },
          });
        const [row] = await tx
          .select()
          .from(receipts)
          .where(eq(receipts.operationId, operationId))
          .for('update');
        if (row.fingerprint !== fingerprint) {
          throw new ConflictError(
            'BANK_IDEMPOTENCY_CONFLICT',
            'Shop operation already belongs to a different order',
          );
        }
        let { decision, transactionId } = row;
        if (!decision) {
          const result = await this.createLocked(tx, data);
          decision = result.success ? 'accepted' : 'rejected';
          transactionId = result.transactionId ?? null;
          await tx
            .update(receipts)
            .set({ decision, transactionId })
            .where(eq(receipts.operationId, operationId));
        }
        // Return a fresh balance even when this is a replay after another deposit.
        const [account] = await tx
          .select({ balance: starBankAccounts.balance })
          .from(starBankAccounts)
          .where(eq(starBankAccounts.id, accountId))
          .for('update');
        if (!account || !Number.isSafeInteger(account.balance)) {
          throw new Error('Missing or invalid shop account');
        }
        return { decision, transactionId, balance: account.balance };
      }),
    );
  }

  async create(transactionData: CreateTransactionData): Promise<{
    success: boolean;
    message?: string;
    transactionId?: number;
    replayed?: true;
  }> {
    const { from: fromId, to: toId, amount, idempotencyKey } = transactionData;

    if (!Number.isSafeInteger(amount) || amount <= 0 || fromId === toId) {
      return { success: false, message: 'Invalid transfer amount or accounts' };
    }

    try {
      const { replayed, ...result } = await this.retryDeadlocks(() =>
        this.db.transaction(async (tx) =>
          this.createLocked(tx, transactionData),
        ),
      );
      // `replayed` is present only (and true) when the key matched an existing ledger row.
      return replayed ? { ...result, replayed: true } : result;
    } catch (error) {
      if (error instanceof ConflictError || error instanceof ForbiddenError) {
        throw error;
      }
      if (this.mysqlErrorCode(error) === 'ER_DUP_ENTRY' && idempotencyKey) {
        const replay = await this.findReplay(this.db, transactionData);
        if (replay) return { ...replay, replayed: true };
      }
      this.logger.error('Failed to create transaction:', error);
      return { success: false, message: 'Transaction failed' };
    }
  }

  /**
   * The same ledger write as `create`, on a transaction the caller owns, so it commits or rolls
   * back together with the caller's other statements. No retry and no catch: a failure throws
   * and the caller's transaction rolls back (a deadlock retry belongs to whoever opened it).
   * `replayed` is true when `idempotencyKey` already has a ledger row for the same operation.
   */
  async createInTransaction(
    tx: DrizzleTx,
    transactionData: CreateTransactionData & { idempotencyKey: string },
  ): Promise<{ transactionId: number; replayed: boolean }> {
    const { from: fromId, amount } = transactionData;
    if (
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      fromId === transactionData.to
    ) {
      throw new Error('Invalid transfer amount or accounts');
    }
    const result = await this.createLocked(tx, transactionData);
    if (!result.success || result.transactionId === undefined) {
      throw new Error(result.message ?? 'Transaction failed');
    }
    return {
      transactionId: result.transactionId,
      replayed: result.replayed === true,
    };
  }

  async setBalance(
    accountId: number,
    targetBalance: number,
    reason: string,
  ): Promise<{
    success: boolean;
    message?: string;
    delta?: number;
    newBalance?: number;
  }> {
    if (!Number.isSafeInteger(targetBalance) || targetBalance < 0) {
      return { success: false, message: 'Target balance must be non-negative' };
    }
    try {
      // FOR UPDATE holds the row lock until commit, so a concurrent transfer cannot
      // land between the read and the set and leave the balance off target. Mirrors `create`.
      return await this.retryDeadlocks(() =>
        this.db.transaction(async (tx) => {
          const systemId = await this.systemAccountId(tx);
          if (accountId === systemId) {
            return {
              success: false,
              message: 'Cannot set the system account balance',
            };
          }
          const [account, system] = await this.lockAccounts(
            tx,
            accountId,
            systemId,
          );
          if (!account) {
            return { success: false, message: 'Account not found' };
          }
          if (!system || system.type !== AccountType.SYSTEM) {
            return { success: false, message: 'System account not found' };
          }
          if (
            !Number.isSafeInteger(account.balance) ||
            !Number.isSafeInteger(system.balance)
          ) {
            return {
              success: false,
              message: 'Balance exceeds the supported range',
            };
          }

          const current = account.balance ?? 0;
          const delta = targetBalance - current;
          if (delta === 0) {
            // Nothing to correct — no ledger noise for a no-op set.
            return { success: true, delta: 0, newBalance: current };
          }

          const systemBalance = system.balance - delta;
          if (
            !Number.isSafeInteger(delta) ||
            !Number.isSafeInteger(systemBalance)
          ) {
            return {
              success: false,
              message: 'Balance exceeds the supported range',
            };
          }

          await tx
            .update(starBankAccounts)
            .set({ balance: targetBalance })
            .where(eq(starBankAccounts.id, accountId));

          // Balance corrections settle the delta against the SYSTEM account.
          const isMint = delta > 0;
          await tx
            .update(starBankAccounts)
            .set({ balance: systemBalance })
            .where(eq(starBankAccounts.id, systemId));

          await tx
            .insert(starBankTransactions)
            .values({
              fromAccountId: isMint ? systemId : accountId,
              toAccountId: isMint ? accountId : systemId,
              amount: Math.abs(delta),
              fromBalance: isMint ? systemBalance : targetBalance,
              toBalance: isMint ? targetBalance : systemBalance,
              reason,
              type: TransactionType.AJUSTE,
              date: new Date(),
            })
            .execute();

          return { success: true, delta, newBalance: targetBalance };
        }),
      );
    } catch (error) {
      this.logger.error('Failed to set balance:', error);
      return { success: false, message: 'Set balance failed' };
    }
  }

  // Accounts owned by a user, as a subquery for IN (…) filters — the previous
  // implementations "filtered" by user with non-filtering joins, so the per-user
  // listings returned the whole bank's rows.
  private ownedAccountIds(uuid: string) {
    return this.db
      .select({ accountId: starBankUserAccounts.accountId })
      .from(starBankUserAccounts)
      .where(eq(starBankUserAccounts.uuid, uuid));
  }

  /** The `before` / `from` / `to` part of a history WHERE, newest-first by id. */
  private rangeConditions(range: HistoryRange): SQL[] {
    const conditions: SQL[] = [];
    if (range.before !== undefined) {
      conditions.push(lt(starBankTransactions.id, range.before));
    }
    if (range.from !== undefined) {
      conditions.push(gte(starBankTransactions.date, new Date(range.from)));
    }
    if (range.to !== undefined) {
      conditions.push(lt(starBankTransactions.date, new Date(range.to)));
    }
    return conditions;
  }

  async findByAccountId(
    accountId: number,
    range: HistoryRange = {},
    callerUuid?: string,
  ): Promise<StarBankTransaction[]> {
    try {
      const toJoin = alias(starBankAccounts, 'to');
      const fromJoin = alias(starBankAccounts, 'from');
      const actorJoin = alias(rotomUsers, 'actor');
      // Ownership flags come from the caller's links, archived accounts included, so a row
      // between MAIN and an archived secondary keeps reading as internal. No caller = false.
      const owned = callerUuid ? this.ownedAccountIds(callerUuid) : null;

      const result = await this.db
        .select({
          id: starBankTransactions.id,
          from: starBankTransactions.fromAccountId,
          to: starBankTransactions.toAccountId,
          isPayer: eq(starBankTransactions.fromAccountId, accountId),
          fromOwned: owned
            ? inArray(starBankTransactions.fromAccountId, owned)
            : sql<boolean>`false`,
          toOwned: owned
            ? inArray(starBankTransactions.toAccountId, owned)
            : sql<boolean>`false`,
          amount: starBankTransactions.amount,
          reason: starBankTransactions.reason,
          fromBalance: starBankTransactions.fromBalance,
          toBalance: starBankTransactions.toBalance,
          type: starBankTransactions.type,
          toName: toJoin.name,
          fromName: fromJoin.name,
          toType: toJoin.type,
          fromType: fromJoin.type,
          date: starBankTransactions.date,
          actorName: actorJoin.username,
          actorIsYou: callerUuid
            ? eq(starBankTransactions.actorUuid, callerUuid)
            : sql<boolean>`false`,
        })
        .from(starBankTransactions)
        .innerJoin(toJoin, eq(starBankTransactions.toAccountId, toJoin.id))
        .innerJoin(
          fromJoin,
          eq(starBankTransactions.fromAccountId, fromJoin.id),
        )
        .leftJoin(actorJoin, eq(starBankTransactions.actorUuid, actorJoin.uuid))
        .where(
          and(
            or(
              eq(starBankTransactions.fromAccountId, accountId),
              eq(starBankTransactions.toAccountId, accountId),
            ),
            ...this.rangeConditions(range),
          ),
        )
        .limit(range.limit ?? 50)
        .orderBy(desc(starBankTransactions.id))
        .execute();

      return result.map(this.mapToEntity);
    } catch (error: any) {
      this.logger.error(
        `Failed to find transactions for account ${accountId}:`,
        error,
      );
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find account transactions: ${error.message}`);
    }
  }

  async findByUserUuid(
    uuid: string,
    range: HistoryRange = {},
  ): Promise<StarBankTransaction[]> {
    try {
      const toJoin = alias(starBankAccounts, 'to');
      const fromJoin = alias(starBankAccounts, 'from');
      const actorJoin = alias(rotomUsers, 'actor');
      const owned = this.ownedAccountIds(uuid);

      const result = await this.db
        .select({
          id: starBankTransactions.id,
          from: starBankTransactions.fromAccountId,
          to: starBankTransactions.toAccountId,
          isPayer: inArray(starBankTransactions.fromAccountId, owned),
          fromOwned: inArray(starBankTransactions.fromAccountId, owned),
          toOwned: inArray(starBankTransactions.toAccountId, owned),
          amount: starBankTransactions.amount,
          reason: starBankTransactions.reason,
          fromBalance: starBankTransactions.fromBalance,
          toBalance: starBankTransactions.toBalance,
          type: starBankTransactions.type,
          toName: toJoin.name,
          fromName: fromJoin.name,
          toType: toJoin.type,
          fromType: fromJoin.type,
          date: starBankTransactions.date,
          actorName: actorJoin.username,
          actorIsYou: eq(starBankTransactions.actorUuid, uuid),
        })
        .from(starBankTransactions)
        .innerJoin(toJoin, eq(starBankTransactions.toAccountId, toJoin.id))
        .innerJoin(
          fromJoin,
          eq(starBankTransactions.fromAccountId, fromJoin.id),
        )
        .leftJoin(actorJoin, eq(starBankTransactions.actorUuid, actorJoin.uuid))
        .where(
          and(
            or(
              inArray(starBankTransactions.fromAccountId, owned),
              inArray(starBankTransactions.toAccountId, owned),
            ),
            ...this.rangeConditions(range),
          ),
        )
        .limit(range.limit ?? 50)
        .orderBy(desc(starBankTransactions.id))
        .execute();

      return result.map(this.mapToEntity);
    } catch (error: any) {
      this.logger.error(`Failed to find transactions for user ${uuid}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find user transactions: ${error.message}`);
    }
  }

  async isPartyToTransaction(
    transactionId: number,
    uuid: string,
  ): Promise<boolean> {
    const [row] = await this.db
      .select({ id: starBankTransactions.id })
      .from(starBankTransactions)
      .innerJoin(
        starBankUserAccounts,
        or(
          eq(
            starBankUserAccounts.accountId,
            starBankTransactions.fromAccountId,
          ),
          eq(starBankUserAccounts.accountId, starBankTransactions.toAccountId),
        ),
      )
      .where(
        and(
          eq(starBankTransactions.id, transactionId),
          eq(starBankUserAccounts.uuid, uuid),
        ),
      )
      .limit(1);
    return Boolean(row);
  }

  async findWebsiteUserId(uuid: string): Promise<number | null> {
    const [row] = await this.db
      .select({ id: boffMediaUsers.id })
      .from(boffMediaUsers)
      .where(eq(boffMediaUsers.uuid, uuid))
      .limit(1);
    return row?.id ?? null;
  }

  async findTransfersByAccount(
    accountId: number,
    limit: number = 10,
  ): Promise<StarBankTransaction[]> {
    try {
      const toJoin = alias(starBankAccounts, 'to');
      const fromJoin = alias(starBankAccounts, 'from');

      const result = await this.db
        .select({
          id: starBankTransactions.id,
          from: starBankTransactions.fromAccountId,
          to: starBankTransactions.toAccountId,
          isPayer: eq(starBankTransactions.fromAccountId, accountId),
          amount: starBankTransactions.amount,
          reason: starBankTransactions.reason,
          fromBalance: starBankTransactions.fromBalance,
          toBalance: starBankTransactions.toBalance,
          type: starBankTransactions.type,
          toName: toJoin.name,
          fromName: fromJoin.name,
          toType: toJoin.type,
          fromType: fromJoin.type,
          date: starBankTransactions.date,
        })
        .from(starBankTransactions)
        .innerJoin(toJoin, eq(starBankTransactions.toAccountId, toJoin.id))
        .innerJoin(
          fromJoin,
          eq(starBankTransactions.fromAccountId, fromJoin.id),
        )
        .where(
          and(
            eq(starBankTransactions.type, TransactionType.TRANSFERENCIA),
            or(
              eq(starBankTransactions.fromAccountId, accountId),
              eq(starBankTransactions.toAccountId, accountId),
            ),
          ),
        )
        .limit(limit)
        .orderBy(desc(starBankTransactions.date))
        .execute();

      return result.map(this.mapToEntity);
    } catch (error: any) {
      this.logger.error(
        `Failed to find transfers for account ${accountId}:`,
        error,
      );
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find account transfers: ${error.message}`);
    }
  }

  async findTransfersByUser(
    uuid: string,
    limit: number = 10,
  ): Promise<StarBankTransaction[]> {
    try {
      const toJoin = alias(starBankAccounts, 'to');
      const fromJoin = alias(starBankAccounts, 'from');
      const owned = this.ownedAccountIds(uuid);

      const result = await this.db
        .select({
          id: starBankTransactions.id,
          from: starBankTransactions.fromAccountId,
          to: starBankTransactions.toAccountId,
          isPayer: inArray(starBankTransactions.fromAccountId, owned),
          amount: starBankTransactions.amount,
          reason: starBankTransactions.reason,
          fromBalance: starBankTransactions.fromBalance,
          toBalance: starBankTransactions.toBalance,
          type: starBankTransactions.type,
          toName: toJoin.name,
          fromName: fromJoin.name,
          toType: toJoin.type,
          fromType: fromJoin.type,
          date: starBankTransactions.date,
        })
        .from(starBankTransactions)
        .innerJoin(toJoin, eq(starBankTransactions.toAccountId, toJoin.id))
        .innerJoin(
          fromJoin,
          eq(starBankTransactions.fromAccountId, fromJoin.id),
        )
        .where(
          and(
            eq(starBankTransactions.type, TransactionType.TRANSFERENCIA),
            or(
              inArray(starBankTransactions.fromAccountId, owned),
              inArray(starBankTransactions.toAccountId, owned),
            ),
          ),
        )
        .limit(limit)
        .orderBy(desc(starBankTransactions.date))
        .execute();

      return result.map(this.mapToEntity);
    } catch (error: any) {
      this.logger.error(`Failed to find transfers for user ${uuid}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find user transfers: ${error.message}`);
    }
  }

  async findByType(
    type: TransactionType,
    limit: number = 50,
  ): Promise<StarBankTransaction[]> {
    try {
      const toJoin = alias(starBankAccounts, 'to');
      const fromJoin = alias(starBankAccounts, 'from');

      const result = await this.db
        .select({
          id: starBankTransactions.id,
          from: starBankTransactions.fromAccountId,
          to: starBankTransactions.toAccountId,
          amount: starBankTransactions.amount,
          reason: starBankTransactions.reason,
          fromBalance: starBankTransactions.fromBalance,
          toBalance: starBankTransactions.toBalance,
          type: starBankTransactions.type,
          toName: toJoin.name,
          fromName: fromJoin.name,
          toType: toJoin.type,
          fromType: fromJoin.type,
          date: starBankTransactions.date,
        })
        .from(starBankTransactions)
        .innerJoin(toJoin, eq(starBankTransactions.toAccountId, toJoin.id))
        .innerJoin(
          fromJoin,
          eq(starBankTransactions.fromAccountId, fromJoin.id),
        )
        .where(eq(starBankTransactions.type, type))
        .limit(limit)
        .orderBy(desc(starBankTransactions.date));

      return result.map(this.mapToEntity);
    } catch (error: any) {
      this.logger.error(`Failed to find transactions by type ${type}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find transactions by type: ${error.message}`);
    }
  }

  async findFaresInto(
    uuid: string,
    toAccountId: number,
    reasonPrefix: string,
  ): Promise<{ id: number; amount: number; reason: string; date: Date }[]> {
    try {
      // `%` and `_` in the prefix are escaped so it matches literally.
      const literal = reasonPrefix.replace(/[\\%_]/g, '\\$&');
      return await this.db
        .select({
          id: starBankTransactions.id,
          amount: starBankTransactions.amount,
          reason: starBankTransactions.reason,
          date: starBankTransactions.date,
        })
        .from(starBankTransactions)
        .where(
          and(
            inArray(
              starBankTransactions.fromAccountId,
              this.ownedAccountIds(uuid),
            ),
            eq(starBankTransactions.toAccountId, toAccountId),
            like(starBankTransactions.reason, `${literal}%`),
          ),
        )
        .orderBy(desc(starBankTransactions.id));
    } catch (error: any) {
      this.logger.error(`Failed to find fares for user ${uuid}:`, error);
      throw new Error(`Failed to find fares: ${error.message}`);
    }
  }

  // ==================== PRIVATE HELPER METHODS ====================

  private mapToEntity(dbResult: any): StarBankTransaction {
    return {
      id: dbResult.id,
      from: dbResult.from,
      to: dbResult.to,
      // MySQL returns 1/0 for boolean select expressions
      isPayer: !!dbResult.isPayer,
      // Only the two history reads select these; other reads leave them absent.
      fromOwned:
        dbResult.fromOwned === undefined ? undefined : !!dbResult.fromOwned,
      toOwned: dbResult.toOwned === undefined ? undefined : !!dbResult.toOwned,
      amount: dbResult.amount,
      reason: dbResult.reason,
      fromBalance: dbResult.fromBalance,
      toBalance: dbResult.toBalance,
      type: dbResult.type as TransactionType,
      date: dbResult.date,
      fromName: dbResult.fromName,
      toName: dbResult.toName,
      fromType: dbResult.fromType,
      toType: dbResult.toType,
      // Who made it is only told to callers linked to the SOURCE account: a payee must not learn
      // which member paid from a shared account. The history reads select `fromOwned`.
      actorName: dbResult.fromOwned ? (dbResult.actorName ?? null) : null,
      actorIsYou: dbResult.fromOwned ? !!dbResult.actorIsYou : undefined,
      displayName: dbResult.isPayer ? dbResult.toName : dbResult.fromName,
      displayAccountType: dbResult.isPayer
        ? dbResult.toType
        : dbResult.fromType,
    };
  }
}
