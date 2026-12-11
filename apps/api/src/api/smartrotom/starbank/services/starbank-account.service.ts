import { Inject, Injectable } from '@nestjs/common';
import { ApiErrorCode } from '@/common/errors/user-error';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '@/common/errors/domain-error';
import {
  STARBANK_ACCOUNT_REPOSITORY_TOKEN,
  STARBANK_TRANSACTION_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/repository.token';
import { StarBankAccount } from '../entities/starbank-account.entity';
import { AccountType } from '../enums/account-type.enum';
import { TransactionType } from '../enums/transaction-type.enum';
import { isHouseAccountType } from '../house-accounts';
import { CreateAccountDto } from '../dto/create-account.dto';
import {
  IStarbankAccountRepository,
  RecipientMatch,
} from '../repositories/interfaces/starbank-account.repository';
import { IStarbankTransactionRepository } from '../repositories/interfaces/starbank-transaction.repository';
import { Logger } from 'nestjs-pino';

/** Matches the varchar(32) of rotom_starbank_accounts.name. */
const MAX_ACCOUNT_NAME_LENGTH = 32;
const MAX_RECIPIENT_RESULTS = 10;
const MAX_ONLINE_RECIPIENTS = 20;

@Injectable()
export class StarbankAccountService {
  constructor(
    private readonly logger: Logger,

    @Inject(STARBANK_ACCOUNT_REPOSITORY_TOKEN)
    private readonly accountRepository: IStarbankAccountRepository,

    @Inject(STARBANK_TRANSACTION_REPOSITORY_TOKEN)
    private readonly transactionRepository: IStarbankTransactionRepository,
  ) {}

  async createAccount(
    createAccountDto: CreateAccountDto,
  ): Promise<StarBankAccount> {
    // Validate inputs
    if (!createAccountDto.uuid || createAccountDto.uuid.trim() === '') {
      throw new ValidationError(
        ApiErrorCode.BANK_ACCOUNT_OWNER_REQUIRED,
        'UUID is required',
      );
    }
    const name = createAccountDto.name?.trim() ?? '';
    if (name === '') {
      throw new ValidationError(
        ApiErrorCode.BANK_ACCOUNT_NAME_INVALID,
        'Account name is required',
      );
    }
    if (name.length > MAX_ACCOUNT_NAME_LENGTH) {
      throw new ValidationError(
        ApiErrorCode.BANK_ACCOUNT_NAME_INVALID,
        `Account name cannot be longer than ${MAX_ACCOUNT_NAME_LENGTH} characters`,
      );
    }

    // For main accounts, check if user already has one
    if (createAccountDto.type === AccountType.MAIN) {
      const existingMain = await this.accountRepository.findUserMainAccount(
        createAccountDto.uuid,
      );
      if (existingMain) {
        throw new ConflictError(
          ApiErrorCode.BANK_MAIN_ACCOUNT_EXISTS,
          'User already has a main account',
        );
      }
    }

    const accountData = {
      uuid: createAccountDto.uuid,
      name,
      type: createAccountDto.type || AccountType.SECONDARY,
      initialBalance: createAccountDto.initialBalance || 0,
      image: createAccountDto.image,
    };

    this.logger.log('Creating account with data:', accountData);

    return await this.accountRepository.create(accountData);
  }

  /**
   * Renames a secondary account and/or replaces its picture.
   *
   * Only SECONDARY accounts are editable, and that is enforced here rather than in the UI:
   * MAIN is created by the server on first login and represents the player, and a house account
   * (the treasury, the market escrow, the taxi's takings) is nobody's to rename.
   *
   * `actor` is null for the trusted game server, which may act on any account.
   */
  async updateAccount(
    accountId: number,
    details: { name?: string; image?: string },
    actor: { uuid?: string; isAdmin: boolean } | null,
  ): Promise<StarBankAccount> {
    const account = await this.accountRepository.findById(accountId);
    if (!account) {
      throw new NotFoundError(
        ApiErrorCode.BANK_SOURCE_ACCOUNT_NOT_FOUND,
        `Account ${accountId} does not exist`,
      );
    }
    if (isHouseAccountType(account.type)) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_ACCOUNT_NOT_YOURS,
        'House accounts cannot be edited',
      );
    }
    if (account.type !== AccountType.SECONDARY) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_ACCOUNT_NOT_YOURS,
        'Only secondary accounts can be edited',
      );
    }

    if (actor && !actor.isAdmin) {
      const owner =
        await this.accountRepository.findAccountOwnerUuid(accountId);
      if (!owner || owner !== actor.uuid) {
        throw new ForbiddenError(
          ApiErrorCode.ACTOR_NOT_SELF,
          'Actor may only edit their own accounts',
        );
      }
    }

    const name = details.name?.trim();
    if (details.name !== undefined && !name) {
      throw new ValidationError(
        ApiErrorCode.BANK_ACCOUNT_NAME_INVALID,
        'Account name cannot be empty',
      );
    }
    if (name && name.length > MAX_ACCOUNT_NAME_LENGTH) {
      throw new ValidationError(
        ApiErrorCode.BANK_ACCOUNT_NAME_INVALID,
        `Account name cannot be longer than ${MAX_ACCOUNT_NAME_LENGTH} characters`,
      );
    }

    await this.accountRepository.updateAccountDetails(accountId, {
      name,
      image: details.image,
    });

    const updated = await this.accountRepository.findById(accountId);
    if (!updated) {
      throw new NotFoundError(
        ApiErrorCode.BANK_SOURCE_ACCOUNT_NOT_FOUND,
        `Account ${accountId} does not exist`,
      );
    }
    return updated;
  }

  /**
   * Archives one of the caller's SECONDARY accounts. Only the owner (Titular) may; a Miembro of
   * a shared account may not (the sweep lands on the Titular's main account), and an admin may not: it
   * is the player's money and the sweep lands on the player's own main account), and only
   * SECONDARY accounts: MAIN is the player and house accounts belong to nobody.
   *
   * The repository does the lock, the sweep and the archive mark in one database transaction;
   * the sweep is the ordinary ledger write, keyed `archive:<id>`, ledgered as «Cierre de «X»».
   * A name stays reserved after archiving (the per-owner unique still covers it).
   */
  async archiveAccount(
    accountId: number,
    actorUuid: string,
  ): Promise<StarBankAccount> {
    const account = await this.accountRepository.findById(accountId);
    if (!account) {
      throw new NotFoundError(
        ApiErrorCode.BANK_SOURCE_ACCOUNT_NOT_FOUND,
        `Account ${accountId} does not exist`,
      );
    }
    const owner = await this.accountRepository.findAccountOwnerUuid(accountId);
    if (!owner || owner !== actorUuid) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_ACCOUNT_NOT_YOURS,
        'Only the owner may archive an account',
      );
    }
    if (account.type !== AccountType.SECONDARY) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_ACCOUNT_NOT_ARCHIVABLE,
        'Only secondary accounts can be archived',
      );
    }
    const main = await this.accountRepository.findUserMainAccount(actorUuid);
    if (!main) {
      throw new NotFoundError(
        ApiErrorCode.BANK_TARGET_ACCOUNT_NOT_FOUND,
        'The player has no main account to receive the balance',
      );
    }

    await this.accountRepository.archiveSecondary(
      accountId,
      main.id,
      async (tx, locked) => {
        await this.transactionRepository.createInTransaction(tx, {
          from: accountId,
          to: main.id,
          amount: locked.balance,
          reason: `Cierre de «${locked.name}»`,
          type: TransactionType.TRANSFERENCIA,
          idempotencyKey: `archive:${accountId}`,
          // The Titular closed it: shown as «por <titular>» to the members of a shared account.
          actorUuid,
        });
      },
    );

    const archived = await this.accountRepository.findById(accountId);
    if (!archived) {
      throw new NotFoundError(
        ApiErrorCode.BANK_SOURCE_ACCOUNT_NOT_FOUND,
        `Account ${accountId} does not exist`,
      );
    }
    return archived;
  }

  async createMainAccount(
    uuid: string,
    username: string,
  ): Promise<StarBankAccount> {
    // Check if main account already exists
    const existingMain = await this.accountRepository.findUserMainAccount(uuid);
    if (existingMain) {
      throw new ConflictError(
        ApiErrorCode.BANK_ALREADY_MEMBER,
        'Main account already exists',
      );
    }

    const createAccountDto: CreateAccountDto = {
      uuid,
      name: username,
      type: AccountType.MAIN,
      initialBalance: 0,
    };

    return await this.createAccount(createAccountDto);
  }

  // House accounts are excluded: `GET /starbank/accounts` is @Public(), and the treasury,
  // the market escrow and each service's takings are not a player-facing list. Read them
  // through the owning domain service (TreasuryService, WigglypopEscrowService, …).
  async getAllAccounts(): Promise<StarBankAccount[]> {
    const accounts = await this.accountRepository.findAll();
    return accounts.filter((account) => !isHouseAccountType(account.type));
  }

  /** Up to 10 players whose name starts with `query`; the caller is never in the list. */
  async searchRecipients(
    query: string,
    callerUuid: string,
    limit: number = MAX_RECIPIENT_RESULTS,
  ): Promise<RecipientMatch[]> {
    return await this.accountRepository.searchRecipients(
      query,
      callerUuid,
      Math.min(Math.max(Math.trunc(limit) || 1, 1), MAX_RECIPIENT_RESULTS),
    );
  }

  /** Main accounts of the players in `uuids` (the ones online), capped, never `callerUuid`. */
  async listRecipientsByUuids(
    uuids: string[],
    callerUuid: string,
    limit: number = MAX_ONLINE_RECIPIENTS,
  ): Promise<RecipientMatch[]> {
    return await this.accountRepository.findRecipientsByUuids(
      uuids,
      callerUuid,
      Math.min(Math.max(Math.trunc(limit) || 1, 1), MAX_ONLINE_RECIPIENTS),
    );
  }

  async getUserAccounts(uuid: string): Promise<StarBankAccount[]> {
    return await this.accountRepository.findByUuid(uuid);
  }

  async getUserMainAccount(
    uuid: string,
  ): Promise<{ id: number; balance: number } | null> {
    return await this.accountRepository.findUserMainAccount(uuid);
  }

  async getUserBalance(uuid: string): Promise<{ balance: number }> {
    try {
      const balance = await this.accountRepository.getUserBalance(uuid);
      return { balance };
    } catch (error: any) {
      this.logger.error(`Failed to get balance for user ${uuid}:`, error);
      return { balance: 0 };
    }
  }

  async getAccountInfo(accountId: number): Promise<StarBankAccount | null> {
    return await this.accountRepository.findById(accountId);
  }

  async getAccountsByType(type: AccountType): Promise<StarBankAccount[]> {
    return await this.accountRepository.findByType(type);
  }

  async checkAccountExists(accountId: number): Promise<boolean> {
    try {
      return await this.accountRepository.checkAccountExists(accountId);
    } catch (error: any) {
      this.logger.error(
        `Failed to check if account ${accountId} exists:`,
        error,
      );
      return false;
    }
  }

  async updateAccountBalance(
    accountId: number,
    newBalance: number,
  ): Promise<boolean> {
    return await this.accountRepository.updateBalance(accountId, newBalance);
  }
}
