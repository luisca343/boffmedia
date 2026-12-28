import { HttpException, Injectable } from '@nestjs/common';
import { ForbiddenError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { StarbankAccountService } from './services/starbank-account.service';
import { StarbankTransactionService } from './services/starbank-transaction.service';
import { StarbankPaymentRequestService } from './services/starbank-payment-request.service';
import { StarbankMemberService } from './services/starbank-member.service';
import { StarbankFavoriteService } from './services/starbank-favorite.service';
import {
  StarBankAccountInvite,
  StarBankAccountSharing,
} from './entities/starbank-shared-account.entity';
import { WingullFacadeService } from '../wingull/wingull.facade.service';
import { CreateAccountDto } from './dto/create-account.dto';
import { CreateTransferDto } from './dto/create-transfer.dto';
import {
  CreateShopTransactionDto,
  SettleShopDto,
} from './dto/create-shop-transaction.dto';
import { SettleMovementDto } from './dto/settle-movement.dto';
import { TransferFromMainDto } from './dto/transfer-from-main.dto';
import { TrainerDefeatMoneyDto } from './dto/trainer-defeat-money.dto';
import { StarBankAccount } from './entities/starbank-account.entity';
import { StarBankTransaction } from './entities/starbank-transaction.entity';
import { StarBankRecipient } from './entities/starbank-recipient.entity';
import { StarBankTransferResult } from './entities/starbank-transfer-result.entity';
import {
  StarBankPaymentRequest,
  StarBankPaymentRequestGroup,
} from './entities/payment-request.entity';
import { CreatePaymentRequestDto } from './dto/payment-request.dto';
import type { HistoryRange } from './repositories/interfaces/starbank-transaction.repository';
import { PresenceService } from '@api/_utils/sockets/presence.service';
import { AccountType } from './enums/account-type.enum';
import { ActorContext } from '@api/_utils/auth/actor';
import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import { Logger } from 'nestjs-pino';
import { ModerationService } from '@api/boffmedia/moderation/moderation.service';
import {
  REPORT_REASON,
  REPORTABLE_CONTENT,
} from '@/_db/schema/BoffMediaModeration';
import {
  MOVEMENT_REPORT_REASONS,
  ReportMovementDto,
} from './dto/report-movement.dto';
import { StarBankMovementReportResult } from './entities/report-movement-result.entity';

@Injectable()
export class StarbankFacadeService {
  constructor(
    private readonly logger: Logger,

    private readonly accountService: StarbankAccountService,
    private readonly transactionService: StarbankTransactionService,
    private readonly wingullFacadeService: WingullFacadeService,
    private readonly presence: PresenceService,
    private readonly requestService: StarbankPaymentRequestService,
    private readonly moderation: ModerationService,
    private readonly memberService: StarbankMemberService,
    private readonly favoriteService: StarbankFavoriteService,
  ) {}

  // ==================== ACCOUNT OPERATIONS ====================

  async createAccount(
    uuid: string,
    name: string,
    image?: string,
  ): Promise<StarBankAccount> {
    if (!name || name.length === 0) {
      return await this.createMainAccount(uuid, name);
    }

    const createAccountDto: CreateAccountDto = {
      uuid,
      name,
      type: AccountType.SECONDARY,
      image,
    };

    return await this.accountService.createAccount(createAccountDto);
  }

  async createMainAccount(
    uuid: string,
    username: string,
  ): Promise<StarBankAccount> {
    return await this.accountService.createMainAccount(uuid, username);
  }

  async updateAccount(
    accountId: number,
    details: { name?: string; image?: string },
    actor: { uuid?: string; isAdmin: boolean } | null,
  ): Promise<StarBankAccount> {
    return await this.accountService.updateAccount(accountId, details, actor);
  }

  async archiveAccount(
    accountId: number,
    actorUuid: string,
  ): Promise<StarBankAccount> {
    return await this.accountService.archiveAccount(accountId, actorUuid);
  }

  /**
   * The send-money picker's search. The repository returns each player's uuid so presence can
   * be looked up; it is mapped to `online` here and dropped, so nothing but the name, the main
   * account id and presence reaches the client. `lastSeen` is only meaningful (and only sent)
   * for a player who is offline.
   */
  async searchRecipients(
    query: string,
    callerUuid: string,
  ): Promise<StarBankRecipient[]> {
    const matches = await this.accountService.searchRecipients(
      query,
      callerUuid,
    );
    return matches.map((match) => {
      const online = this.presence.isOnline(match.uuid);
      return {
        name: match.name,
        accountId: match.accountId,
        online,
        lastSeen: online ? null : (match.lastSeenAt?.toISOString() ?? null),
      };
    });
  }

  /** Players with a live socket right now (main accounts, never the caller), same shape as the search. */
  async listOnlineRecipients(callerUuid: string): Promise<StarBankRecipient[]> {
    const matches = await this.accountService.listRecipientsByUuids(
      this.presence.onlineUuids(),
      callerUuid,
    );
    return matches.map((match) => ({
      name: match.name,
      accountId: match.accountId,
      online: true,
      lastSeen: null,
    }));
  }

  /** The caller's starred players, shaped and presence-checked like the recipients search. */
  async listFavorites(callerUuid: string): Promise<StarBankRecipient[]> {
    const matches = await this.favoriteService.list(callerUuid);
    return matches.map((match) => {
      const online = this.presence.isOnline(match.uuid);
      return {
        name: match.name,
        accountId: match.accountId,
        online,
        lastSeen: online ? null : (match.lastSeenAt?.toISOString() ?? null),
      };
    });
  }

  async addFavorite(callerUuid: string, accountId: number): Promise<void> {
    await this.favoriteService.add(callerUuid, accountId);
  }

  async removeFavorite(callerUuid: string, accountId: number): Promise<void> {
    await this.favoriteService.remove(callerUuid, accountId);
  }

  async getAllAccounts(): Promise<StarBankAccount[]> {
    return await this.accountService.getAllAccounts();
  }

  async getAccounts(uuid: string): Promise<StarBankAccount[]> {
    return await this.accountService.getUserAccounts(uuid);
  }

  async getMainAccount(
    uuid: string,
  ): Promise<{ id: number; balance: number } | null> {
    return await this.accountService.getUserMainAccount(uuid);
  }

  async getBalance(uuid: string): Promise<{ balance: number }> {
    return await this.accountService.getUserBalance(uuid);
  }

  async getAccountInfo(accountId: number): Promise<StarBankAccount | null> {
    return await this.accountService.getAccountInfo(accountId);
  }

  // ==================== TRANSACTION OPERATIONS ====================

  async transfer(
    from: number,
    to: number,
    amount: number,
    concept: string,
    actor?: ActorContext,
    idempotencyKey?: string,
  ): Promise<StarBankTransferResult> {
    const transferDto: CreateTransferDto = {
      from,
      to,
      amount,
      concept,
    };

    const result = await this.transactionService.transfer(
      transferDto,
      actor,
      idempotencyKey,
    );

    // Update balance in game after successful transfer (non-blocking)
    try {
      const fromAccount = await this.getAccountInfo(from);
      const toAccount = await this.getAccountInfo(to);

      const accounts = [fromAccount, toAccount].filter(
        (acc) => acc && acc.type === AccountType.MAIN,
      );

      for (const account of accounts) {
        if (account && account.uuid) {
          await this.updateBalance({
            balance: account.balance,
            type: account.type,
            uuid: account.uuid,
          });
        }
      }
    } catch (error: any) {
      this.logger.warn(
        'Failed to update balance in game after transfer, continuing anyway:',
        error.message,
      );
    }

    return result;
  }

  async transferFromMain(
    uuid: string,
    to: number,
    amount: number,
    concept: string,
    actor?: ActorContext,
  ): Promise<void> {
    const transferDto: TransferFromMainDto = {
      uuid,
      to,
      amount,
      concept,
    };

    await this.transactionService.transferFromMain(transferDto, actor);

    // Mirror the new balance to the game (non-blocking); both sides, since the receiver
    // can be another player's main account.
    try {
      const mainAccount = await this.getMainAccount(uuid);
      if (mainAccount) {
        await this.updateBalance({
          balance: mainAccount.balance,
          type: AccountType.MAIN,
          uuid,
        });
      }
      const toAccount = await this.getAccountInfo(to);
      if (toAccount && toAccount.type === AccountType.MAIN && toAccount.uuid) {
        await this.updateBalance({
          balance: toAccount.balance,
          type: toAccount.type,
          uuid: toAccount.uuid,
        });
      }
    } catch (error: any) {
      this.logger.warn(
        `Failed to update balance in game for user ${uuid}, continuing anyway:`,
        error.message,
      );
    }
  }

  async transferFromSystem(
    accountId: number,
    amount: number,
    concept: string,
  ): Promise<void> {
    await this.transactionService.transferFromSystem(
      accountId,
      amount,
      concept,
    );

    // Update balance in game after successful transfer (non-blocking)
    try {
      const account = await this.getAccountInfo(accountId);
      if (account && account.type === AccountType.MAIN && account.uuid) {
        await this.updateBalance({
          balance: account.balance,
          type: account.type,
          uuid: account.uuid,
        });
      }
    } catch (error: any) {
      this.logger.warn(
        `Failed to update balance in game for account ${accountId}, continuing anyway:`,
        error.message,
      );
    }
  }

  // The initiating server consumes the receipt directly. An independent
  // balance push could reach the game before its inventory is ready.
  settleShop(dto: SettleShopDto) {
    return this.transactionService.settleShop(dto);
  }

  // No balance push here either: the receipt already carries the new balance.
  settleMovement(dto: SettleMovementDto) {
    return this.transactionService.settleMovement(dto);
  }

  async shop(shopData: CreateShopTransactionDto): Promise<void> {
    await this.transactionService.processShopTransaction(shopData);

    // Update balance in game after successful transaction (non-blocking)
    try {
      const mainAccount = await this.getMainAccount(shopData.uuid);
      if (mainAccount) {
        await this.updateBalance({
          balance: mainAccount.balance,
          type: AccountType.MAIN,
          uuid: shopData.uuid,
        });
      }
    } catch (error: any) {
      this.logger.warn(
        `Failed to update balance in game after shop transaction for user ${shopData.uuid}, continuing anyway:`,
        error.message,
      );
    }
  }

  async setBalance(
    uuid: string,
    balance: number,
    concept: string,
  ): Promise<{ balance: number; delta: number }> {
    const result = await this.transactionService.setBalance(
      uuid,
      balance,
      concept,
    );

    // Mirror the new balance to the game (non-blocking); a no-op push when the values already agree.
    try {
      const mainAccount = await this.getMainAccount(uuid);
      if (mainAccount) {
        await this.updateBalance({
          balance: mainAccount.balance,
          type: AccountType.MAIN,
          uuid,
        });
      }
    } catch (error: any) {
      this.logger.warn(
        `Failed to update balance in game after set for user ${uuid}, continuing anyway:`,
        error.message,
      );
    }

    return result;
  }

  async trainerDefeat(amount: number, uuid: string): Promise<void> {
    const trainerDto: TrainerDefeatMoneyDto = {
      uuid,
      money: amount,
    };

    let currentGameBalance: number;
    try {
      currentGameBalance = await this.wingullFacadeService.getCurrentBalance(
        uuid,
        amount,
      );
    } catch (error: any) {
      // Game economy server unreachable/erroring: fall back to the player's
      // stored main-account balance plus the reward, mirroring what the game
      // would report post-credit, so the reward still lands (diff === amount)
      // instead of 500ing.
      const mainAccount = await this.getMainAccount(uuid);
      if (!mainAccount) {
        throw error;
      }
      this.logger.warn(
        `Game balance lookup failed for ${uuid}, falling back to stored main-account balance + reward: ${error.message}`,
      );
      currentGameBalance = mainAccount.balance + amount;
    }

    await this.transactionService.processTrainerDefeat(
      trainerDto,
      currentGameBalance,
    );
  }

  // ==================== PAYMENT REQUESTS (Pedir / Dividir) ====================

  async createPaymentRequest(
    dto: CreatePaymentRequestDto,
    callerUuid: string,
  ): Promise<StarBankPaymentRequestGroup> {
    return await this.requestService.create(dto, callerUuid);
  }

  async getMyPaymentRequests(
    callerUuid: string,
  ): Promise<StarBankPaymentRequest[]> {
    return await this.requestService.listMine(callerUuid);
  }

  async payPaymentRequest(
    id: number,
    callerUuid: string,
    fromAccountId?: number,
  ): Promise<StarBankTransferResult> {
    const result = await this.requestService.pay(id, callerUuid, fromAccountId);
    // A replay moved nothing, so there is nothing new to mirror to the game.
    if (!result.replayed) {
      await this.pushBalanceToGame(callerUuid);
      await this.pushBalanceToGame(result.requesterUuid);
    }
    return { transactionId: result.transactionId };
  }

  async declinePaymentRequest(
    id: number,
    callerUuid: string,
  ): Promise<StarBankPaymentRequest> {
    return await this.requestService.decline(id, callerUuid);
  }

  async cancelPaymentRequest(
    id: number,
    callerUuid: string,
  ): Promise<StarBankPaymentRequest> {
    return await this.requestService.cancel(id, callerUuid);
  }

  async remindPaymentRequest(
    id: number,
    callerUuid: string,
  ): Promise<StarBankPaymentRequest> {
    return await this.requestService.remind(id, callerUuid);
  }

  // ==================== SHARED ACCOUNTS (Titular / Miembro) ====================

  async inviteMember(
    accountId: number,
    callerUuid: string,
    inviteeAccountId: number,
    dailyLimit?: number | null,
  ): Promise<StarBankAccountInvite> {
    return await this.memberService.invite(
      accountId,
      callerUuid,
      inviteeAccountId,
      dailyLimit,
    );
  }

  async getMyAccountInvites(
    callerUuid: string,
  ): Promise<StarBankAccountInvite[]> {
    return await this.memberService.listMyInvites(callerUuid);
  }

  async acceptAccountInvite(
    id: number,
    callerUuid: string,
  ): Promise<StarBankAccountInvite> {
    return await this.memberService.accept(id, callerUuid);
  }

  async declineAccountInvite(
    id: number,
    callerUuid: string,
  ): Promise<StarBankAccountInvite> {
    return await this.memberService.decline(id, callerUuid);
  }

  async getAccountSharing(
    accountId: number,
    callerUuid: string,
  ): Promise<StarBankAccountSharing> {
    return await this.memberService.getSharing(accountId, callerUuid);
  }

  async setMemberLimit(
    accountId: number,
    callerUuid: string,
    memberAccountId: number,
    dailyLimit: number | null,
  ): Promise<StarBankAccountSharing> {
    return await this.memberService.setLimit(
      accountId,
      callerUuid,
      memberAccountId,
      dailyLimit,
    );
  }

  async removeMember(
    accountId: number,
    callerUuid: string,
    memberAccountId: number,
  ): Promise<StarBankAccountSharing> {
    return await this.memberService.remove(
      accountId,
      callerUuid,
      memberAccountId,
    );
  }

  // ==================== REWARD MINT (inside the caller's transaction) ====================

  /** Account ids for a reward mint, read before the caller opens its transaction. */
  async resolveMintAccounts(
    uuid: string,
  ): Promise<{ toAccountId: number; fromAccountId: number } | null> {
    return await this.transactionService.resolveMintAccounts(uuid);
  }

  /**
   * Pays a RECOMPENSA on the caller's transaction. Does not push the new balance to the game:
   * the transaction has not committed yet, so the caller pushes after commit with
   * `pushBalanceToGame`.
   */
  async mintRewardInTransaction(
    tx: DrizzleTx,
    data: {
      toAccountId: number;
      fromAccountId: number;
      amount: number;
      reason: string;
      idempotencyKey: string;
    },
  ): Promise<{ transactionId: number; replayed: boolean }> {
    return await this.transactionService.mintToMainInTransaction(tx, data);
  }

  /** Mirrors the player's committed MAIN balance to the game. Never throws. */
  async pushBalanceToGame(uuid: string): Promise<void> {
    try {
      const mainAccount = await this.getMainAccount(uuid);
      if (mainAccount) {
        await this.updateBalance({
          balance: mainAccount.balance,
          type: AccountType.MAIN,
          uuid,
        });
      }
    } catch (error: any) {
      this.logger.warn(
        `Failed to update balance in game for user ${uuid}, continuing anyway:`,
        error.message,
      );
    }
  }

  // ==================== TRANSACTION HISTORY ====================

  /**
   * The caller must own the account they are asking about.
   *
   * These two per-ACCOUNT reads take a numeric id, not a uuid, so the ownership
   * question cannot be answered by scoping the query the way the per-uuid
   * routes do -- somebody has to look up who the account belongs to. The check
   * lives HERE rather than in the controller so a second caller cannot reach
   * the history without it.
   *
   * Until this existed the two routes were reachable by any signed-in player
   * with any account id, and before the class-level `@Public()` came off this
   * controller they were reachable with no credential at all: a numeric id is
   * the easiest thing in the world to enumerate, and what came back was another
   * player's transaction history.
   */
  private async assertOwnsAccount(
    accountId: number,
    callerUuid: string,
  ): Promise<void> {
    const owned = await this.accountService.getUserAccounts(callerUuid);
    if (!owned.some((a) => a.id === accountId)) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_ACCOUNT_NOT_YOURS,
        'That account does not belong to you.',
      );
    }
  }

  async getTransactions(
    account: number,
    range: HistoryRange = {},
    callerUuid?: string,
  ): Promise<StarBankTransaction[]> {
    // Optional in the signature, required in practice: the parameter is new and
    // making it mandatory would be a compile error in every existing caller,
    // which is the change most likely to be "fixed" by passing undefined. A
    // missing caller is refused instead.
    if (!callerUuid) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_ACCOUNT_NOT_YOURS,
        'A session is required to read an account.',
      );
    }
    await this.assertOwnsAccount(account, callerUuid);
    return await this.transactionService.getAccountTransactions(
      account,
      range,
      callerUuid,
    );
  }

  /**
   * «Reportar un problema» on a receipt. Files the report in the moderation registry as
   * `other` with the Starbank reason and the player's text in `detail`. Only a party to the
   * movement may report it (checked here, not in the client), and the registry's reporter is a
   * website account, so a player with none linked is refused with a clear code.
   */
  async reportMovement(
    transactionId: number,
    dto: ReportMovementDto,
    callerUuid: string,
  ): Promise<StarBankMovementReportResult> {
    const isParty = await this.transactionService.isPartyToTransaction(
      transactionId,
      callerUuid,
    );
    if (!isParty) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_TRANSACTION_NOT_YOURS,
        'The caller is not a party to that movement.',
      );
    }
    const reporterUserId =
      await this.transactionService.findWebsiteUserId(callerUuid);
    if (reporterUserId == null) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_REPORT_NO_WEB_ACCOUNT,
        'The player has no linked website account to file a report from.',
      );
    }

    const label = MOVEMENT_REPORT_REASONS[dto.reason];
    const ack = await this.moderation.report(
      reporterUserId,
      {
        contentType: REPORTABLE_CONTENT.STARBANK_MOVEMENT,
        contentId: String(transactionId),
        reason: REPORT_REASON.OTHER,
        detail: dto.detail ? `${label}: ${dto.detail}` : label,
      },
      { dedicatedEntry: true },
    );
    if (ack.reportId == null) {
      // The report was filed but the read-back found nothing: a fake R-0000 would hide that.
      throw new Error(
        `Report for movement ${transactionId} was filed but its id could not be read back.`,
      );
    }
    return { reportId: ack.reportId, duplicate: ack.duplicate };
  }

  async getTransactionsByUUID(
    uuid: string,
    range: HistoryRange = {},
  ): Promise<StarBankTransaction[]> {
    return await this.transactionService.getUserTransactions(uuid, range);
  }

  async getTransfers(
    account: number,
    callerUuid?: string,
  ): Promise<StarBankTransaction[]> {
    if (!callerUuid) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_ACCOUNT_NOT_YOURS,
        'A session is required to read an account.',
      );
    }
    await this.assertOwnsAccount(account, callerUuid);
    return await this.transactionService.getAccountTransfers(account, 10);
  }

  async getTransfersByUUID(uuid: string): Promise<StarBankTransaction[]> {
    return await this.transactionService.getUserTransfers(uuid, 10);
  }

  // ==================== BALANCE MANAGEMENT ====================

  private async updateBalance(account: {
    balance: number;
    type: AccountType | string;
    uuid: string;
  }): Promise<void> {
    try {
      await this.wingullFacadeService.updateBalance(account);
    } catch (error: any) {
      this.logger.error('Error updating balance in game:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Balance update failed: ${error.message}`);
    }
  }
}
