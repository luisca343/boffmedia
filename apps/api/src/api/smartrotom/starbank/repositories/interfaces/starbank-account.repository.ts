import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import { BaseRepository } from '@api/_utils/repositories/base-repository.interface';
import { StarBankAccount } from '../../entities/starbank-account.entity';
import { AccountType } from '../../enums/account-type.enum';

export interface CreateAccountData {
  uuid: string;
  name: string;
  type?: AccountType;
  initialBalance?: number;
  image?: string;
}

/** A player the send-money picker may offer. `uuid` is server-side only. */
export interface RecipientMatch {
  uuid: string;
  name: string;
  accountId: number;
  /** When the player's last SmartRotom socket closed; null before their first disconnect. */
  lastSeenAt: Date | null;
}

export interface IStarbankAccountRepository extends BaseRepository<
  StarBankAccount,
  CreateAccountData,
  Partial<CreateAccountData>
> {
  findByUuid(uuid: string): Promise<StarBankAccount[]>;
  findUserMainAccount(
    uuid: string,
  ): Promise<{ id: number; balance: number } | null>;
  findByType(type: AccountType): Promise<StarBankAccount[]>;
  findAccountOwnerUuid(accountId: number): Promise<string | null>;
  updateAccountDetails(
    accountId: number,
    details: { name?: string; image?: string },
  ): Promise<void>;
  // House accounts are resolved by (type, name): SERVICE has one row per app, so type
  // alone stops identifying a single account. See starbank/house-accounts.ts.
  findHouseAccount(
    type: AccountType,
    name: string,
  ): Promise<StarBankAccount | null>;
  createOwnerlessAccount(name: string, type: AccountType): Promise<number>;
  /** MAIN accounts of players whose name starts with `query` (LIKE-escaped), never `excludeUuid`. */
  searchRecipients(
    query: string,
    excludeUuid: string,
    limit?: number,
  ): Promise<RecipientMatch[]>;
  /** MAIN accounts of the given players (never `excludeUuid`), by name, at most `limit`. */
  findRecipientsByUuids(
    uuids: string[],
    excludeUuid: string,
    limit: number,
  ): Promise<RecipientMatch[]>;
  /**
   * Archives a SECONDARY account atomically: locks it and MAIN, runs `sweep` (called only with
   * a balance > 0, on the same transaction) and sets archived_at. Throws ConflictError
   * BANK_ACCOUNT_ARCHIVED if already archived, ForbiddenError BANK_ACCOUNT_NOT_ARCHIVABLE if
   * not SECONDARY.
   */
  archiveSecondary(
    accountId: number,
    mainAccountId: number,
    sweep: (
      tx: DrizzleTx,
      account: { balance: number; name: string },
    ) => Promise<void>,
  ): Promise<void>;
  updateBalance(accountId: number, newBalance: number): Promise<boolean>;
  getUserBalance(uuid: string): Promise<number>;
  checkAccountExists(accountId: number): Promise<boolean>;
}
