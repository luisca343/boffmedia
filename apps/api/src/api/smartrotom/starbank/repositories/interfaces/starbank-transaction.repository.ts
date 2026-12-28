import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import { StarBankTransaction } from '../../entities/starbank-transaction.entity';
import { TransactionType } from '../../enums/transaction-type.enum';

/** Paging and range for the history reads; every field is optional. */
export interface HistoryRange {
  /** Rows per page (default 50). */
  limit?: number;
  /** Exclusive id cursor: only rows with an id lower than this. */
  before?: number;
  /** Inclusive start instant, ISO 8601. */
  from?: string;
  /** Exclusive end instant, ISO 8601. */
  to?: string;
}

export interface CreateTransactionData {
  from: number;
  to: number;
  amount: number;
  reason: string;
  type: TransactionType;
  idempotencyKey?: string;
  /**
   * The player who pressed the button, when a person (not the server) moved the money out of
   * `from`. The repository then requires them to be linked to `from`, enforces a Miembro's
   * daily limit inside the same transaction, and writes it on the ledger row. Leave it out for
   * everything the server does on its own.
   */
  actorUuid?: string;
}

export interface IStarbankTransactionRepository {
  settleShop(
    operationId: string,
    accountId: number,
    data: CreateTransactionData,
    details: [string, string, string, number, number],
  ): Promise<{
    decision: 'accepted' | 'rejected';
    balance: number;
    transactionId: number | null;
  }>;
  /** `replayed` is present (true) only when the idempotency key matched an existing ledger row. */
  create(transactionData: CreateTransactionData): Promise<{
    success: boolean;
    message?: string;
    transactionId?: number;
    replayed?: true;
  }>;
  /**
   * `create`'s ledger write on a transaction the caller owns (no retry, no catch: a failure
   * throws so the caller's transaction rolls back). `replayed` is true when the idempotency
   * key already has a ledger row for the same operation.
   */
  createInTransaction(
    tx: DrizzleTx,
    transactionData: CreateTransactionData & { idempotencyKey: string },
  ): Promise<{ transactionId: number; replayed: boolean }>;
  /**
   * Atomically set an account's balance to an absolute target, ledgering the
   * signed delta as an AJUSTE against the SYSTEM house account. Reads the
   * balance under a row lock in the same transaction as the write, so there is
   * no read-modify-write race. `delta`/`newBalance` are populated on success.
   */
  setBalance(
    accountId: number,
    targetBalance: number,
    reason: string,
  ): Promise<{
    success: boolean;
    message?: string;
    delta?: number;
    newBalance?: number;
  }>;
  findByAccountId(
    accountId: number,
    range?: HistoryRange,
    callerUuid?: string,
  ): Promise<StarBankTransaction[]>;
  findByUserUuid(
    uuid: string,
    range?: HistoryRange,
  ): Promise<StarBankTransaction[]>;
  findTransfersByAccount(
    accountId: number,
    limit?: number,
  ): Promise<StarBankTransaction[]>;
  findTransfersByUser(
    uuid: string,
    limit?: number,
  ): Promise<StarBankTransaction[]>;
  /** True when one of the player's accounts (archived ones too) is source or destination. */
  isPartyToTransaction(transactionId: number, uuid: string): Promise<boolean>;
  /** The website account linked to a player uuid, or null. */
  findWebsiteUserId(uuid: string): Promise<number | null>;
  findByType(
    type: TransactionType,
    limit?: number,
  ): Promise<StarBankTransaction[]>;
  /**
   * Every transfer the player made into one account whose reason starts with a prefix — the
   * taxi's trip history, read straight off the ledger. Newest first and deliberately NOT
   * paged or capped: a player's whole history is the point. The payer is matched through the
   * player's own accounts (archived ones too), never through a client-supplied account id.
   */
  findFaresInto(
    uuid: string,
    toAccountId: number,
    reasonPrefix: string,
  ): Promise<{ id: number; amount: number; reason: string; date: Date }[]>;
}
