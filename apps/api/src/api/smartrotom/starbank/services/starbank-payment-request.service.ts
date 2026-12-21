import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Logger } from 'nestjs-pino';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import {
  STARBANK_ACCOUNT_REPOSITORY_TOKEN,
  STARBANK_PAYMENT_REQUEST_REPOSITORY_TOKEN,
  STARBANK_TRANSACTION_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/repository.token';
import { NotificationsService } from '../../notifications/notifications.service';
import { AccountType } from '../enums/account-type.enum';
import { TransactionType } from '../enums/transaction-type.enum';
import {
  CreatePaymentRequestDto,
  MAX_REQUEST_PAYERS,
} from '../dto/payment-request.dto';
import {
  StarBankPaymentRequest,
  StarBankPaymentRequestGroup,
} from '../entities/payment-request.entity';
import { IStarbankAccountRepository } from '../repositories/interfaces/starbank-account.repository';
import {
  IStarbankPaymentRequestRepository,
  PaymentRequestRecord,
} from '../repositories/interfaces/starbank-payment-request.repository';
import { IStarbankTransactionRepository } from '../repositories/interfaces/starbank-transaction.repository';

/** One reminder per request per hour; read from the row, no job involved. */
export const REMIND_COOLDOWN_MS = 60 * 60 * 1000;
/** Resolved requests stay listed this long so the Bandeja can show Pagó / Rechazada. */
export const RESOLVED_VISIBLE_MS = 30 * 24 * 60 * 60 * 1000;
const LIST_LIMIT = 200;
const INBOX_LINK = '/smartrotom/starbank';

const fmt = (amount: number) => `${amount.toLocaleString('es-ES')} ₽`;

@Injectable()
export class StarbankPaymentRequestService {
  constructor(
    private readonly logger: Logger,
    @Inject(STARBANK_ACCOUNT_REPOSITORY_TOKEN)
    private readonly accountRepository: IStarbankAccountRepository,
    @Inject(STARBANK_TRANSACTION_REPOSITORY_TOKEN)
    private readonly transactionRepository: IStarbankTransactionRepository,
    @Inject(STARBANK_PAYMENT_REQUEST_REPOSITORY_TOKEN)
    private readonly requestRepository: IStarbankPaymentRequestRepository,
    private readonly notifications: NotificationsService,
  ) {}

  private invalid(message: string): ValidationError {
    return new ValidationError(ApiErrorCode.BANK_REQUEST_INVALID, message);
  }

  /** Notifying never fails the operation it reports on: best-effort, logged. */
  private async notify(
    userUuid: string,
    type: string,
    title: string,
    body: string,
  ): Promise<void> {
    try {
      await this.notifications.createNotification({
        userUuid,
        type,
        title,
        body,
        link: INBOX_LINK,
      });
    } catch (error: any) {
      this.logger.error(
        `Starbank notification ${type} to ${userUuid} failed: ${error?.message}`,
      );
    }
  }

  private toView(
    record: PaymentRequestRecord,
    callerUuid: string,
    now = Date.now(),
  ): StarBankPaymentRequest {
    const outgoing = record.requesterUuid === callerUuid;
    return {
      id: record.id,
      groupId: record.groupId,
      direction: outgoing ? 'outgoing' : 'incoming',
      status: record.status,
      amount: record.amount,
      concept: record.concept,
      requesterName: record.requesterName,
      payerName: record.payerName,
      createdAt: record.createdAt,
      resolvedAt: record.resolvedAt,
      paidTransactionId: record.paidTxId,
      canRemind:
        outgoing &&
        record.status === 'pending' &&
        (!record.lastRemindedAt ||
          now - record.lastRemindedAt.getTime() >= REMIND_COOLDOWN_MS),
    };
  }

  private async load(id: number): Promise<PaymentRequestRecord> {
    const record = await this.requestRepository.findById(id);
    if (!record) {
      throw new NotFoundError(
        ApiErrorCode.BANK_REQUEST_NOT_FOUND,
        'Payment request not found',
      );
    }
    return record;
  }

  /**
   * An account of the caller's, or the main one when none is named. `asTitular` is for the
   * account a request LANDS on: its name_scope (the Titular) is what the request names, notifies
   * and lets cancel it, so a Miembro of a shared account cannot ask for money into it. Paying
   * may come from any account the caller is linked to; the Miembro's daily limit is enforced
   * in the transfer's own transaction.
   */
  private async ownAccountId(
    uuid: string,
    accountId: number | undefined,
    asTitular = false,
  ): Promise<number> {
    if (accountId === undefined) {
      const main = await this.accountRepository.findUserMainAccount(uuid);
      if (!main) {
        throw new NotFoundError(
          ApiErrorCode.BANK_SOURCE_ACCOUNT_NOT_FOUND,
          'Main account not found',
        );
      }
      return main.id;
    }
    const owned = await this.accountRepository.findByUuid(uuid);
    if (
      !owned.some(
        (account) =>
          account.id === accountId &&
          (!asTitular || account.role === 'TITULAR'),
      )
    ) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_ACCOUNT_NOT_OWNED,
        'That account does not belong to you',
      );
    }
    return accountId;
  }

  // ==================== PEDIR / DIVIDIR ====================

  async create(
    dto: CreatePaymentRequestDto,
    requesterUuid: string,
  ): Promise<StarBankPaymentRequestGroup> {
    const split = dto.split === true;
    const payerAccountIds = [...new Set(dto.payerAccountIds)];
    if (
      payerAccountIds.length === 0 ||
      payerAccountIds.length > MAX_REQUEST_PAYERS
    ) {
      throw this.invalid('Pick between 1 and 20 players');
    }
    if (!split && payerAccountIds.length !== 1) {
      throw this.invalid('A plain request goes to exactly one player');
    }
    if (!Number.isSafeInteger(dto.amount) || dto.amount < 1) {
      throw this.invalid('Amount must be a positive whole number');
    }

    // «Contarme» only means something when dividing, and the requester is one more share.
    const shares = payerAccountIds.length + (split && dto.includeMe ? 1 : 0);
    const share = split ? Math.floor(dto.amount / shares) : dto.amount;
    if (share < 1) {
      throw this.invalid('The total is too small to divide');
    }
    // What nobody else is asked for stays with the requester: the remainder of the division.
    const requesterShare = split
      ? dto.amount - share * payerAccountIds.length
      : 0;

    const requesterAccountId = await this.ownAccountId(
      requesterUuid,
      dto.requesterAccountId,
      true,
    );

    // Each payer is the owner of a MAIN account; the client only ever knew that account's id.
    const payerUuids: string[] = [];
    for (const accountId of payerAccountIds) {
      const account = await this.accountRepository.findById(accountId);
      const ownerUuid = account
        ? await this.accountRepository.findAccountOwnerUuid(accountId)
        : null;
      if (!account || account.type !== AccountType.MAIN || !ownerUuid) {
        throw this.invalid('That player cannot be asked for money');
      }
      if (ownerUuid === requesterUuid) {
        throw this.invalid('You cannot ask yourself for money');
      }
      payerUuids.push(ownerUuid);
    }

    const groupId = randomUUID();
    const ids = await this.requestRepository.createMany(
      payerUuids.map((payerUuid) => ({
        groupId,
        requesterAccountId,
        payerUuid,
        amount: share,
        concept: dto.concept,
      })),
    );

    const records: PaymentRequestRecord[] = [];
    for (const id of ids) records.push(await this.load(id));
    for (const record of records) {
      await this.notify(
        record.payerUuid,
        'starbank.request',
        `${record.requesterName} te pide ${fmt(record.amount)}`,
        record.concept,
      );
    }

    return {
      groupId,
      requesterShare,
      requests: records.map((record) => this.toView(record, requesterUuid)),
    };
  }

  async listMine(uuid: string): Promise<StarBankPaymentRequest[]> {
    const now = Date.now();
    const records = await this.requestRepository.listForUser(
      uuid,
      new Date(now - RESOLVED_VISIBLE_MS),
      LIST_LIMIT,
    );
    return records.map((record) => this.toView(record, uuid, now));
  }

  // ==================== PAGAR ====================

  /**
   * The lock, the transfer and the status change commit together (see the repository's
   * `settle`), keyed `request:<id>`: a double press or a retry pays once and gets the same id.
   */
  async pay(
    id: number,
    payerUuid: string,
    fromAccountId?: number,
  ): Promise<{
    transactionId: number;
    replayed: boolean;
    requesterUuid: string;
  }> {
    const record = await this.load(id);
    if (record.payerUuid !== payerUuid) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_REQUEST_NOT_YOURS,
        'Only the payer can pay this request',
      );
    }
    const from = await this.ownAccountId(payerUuid, fromAccountId);

    const result = await this.requestRepository.settle(
      id,
      payerUuid,
      async (tx, request) => {
        try {
          const { transactionId } =
            await this.transactionRepository.createInTransaction(tx, {
              from,
              to: request.requesterAccountId,
              amount: request.amount,
              reason: request.concept,
              type: TransactionType.TRANSFERENCIA,
              idempotencyKey: `request:${request.id}`,
              actorUuid: payerUuid,
            });
          return { transactionId };
        } catch (error: any) {
          // createInTransaction reports a business failure as a plain Error; the client needs
          // the catalog code for "not enough money", everything else is a failed transfer.
          if (/insufficient balance/i.test(error?.message ?? '')) {
            throw new ConflictError(
              ApiErrorCode.BANK_INSUFFICIENT_FUNDS,
              'Insufficient balance',
            );
          }
          if (
            error instanceof ConflictError ||
            error instanceof ForbiddenError
          ) {
            throw error;
          }
          throw new ConflictError(
            ApiErrorCode.BANK_TRANSFER_FAILED,
            error?.message ?? 'Transfer failed',
          );
        }
      },
    );

    if (!result.replayed) {
      await this.notify(
        record.requesterUuid,
        'starbank.request.paid',
        `${record.payerName} te ha pagado ${fmt(record.amount)}`,
        record.concept,
      );
    }
    return { ...result, requesterUuid: record.requesterUuid };
  }

  // ==================== RECHAZAR / CANCELAR / RECORDAR ====================

  private async assertPending(id: number): Promise<never> {
    const current = await this.load(id);
    throw new ConflictError(
      ApiErrorCode.BANK_REQUEST_NOT_PENDING,
      `Payment request is ${current.status}`,
    );
  }

  async decline(id: number, uuid: string): Promise<StarBankPaymentRequest> {
    const record = await this.load(id);
    if (record.payerUuid !== uuid) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_REQUEST_NOT_YOURS,
        'Only the payer can decline this request',
      );
    }
    if (!(await this.requestRepository.resolveIfPending(id, 'declined'))) {
      return await this.assertPending(id);
    }
    await this.notify(
      record.requesterUuid,
      'starbank.request.declined',
      `${record.payerName} ha rechazado tu solicitud`,
      `${fmt(record.amount)} · ${record.concept}`,
    );
    return this.toView(await this.load(id), uuid);
  }

  async cancel(id: number, uuid: string): Promise<StarBankPaymentRequest> {
    const record = await this.load(id);
    if (record.requesterUuid !== uuid) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_REQUEST_NOT_YOURS,
        'Only the requester can cancel this request',
      );
    }
    if (!(await this.requestRepository.resolveIfPending(id, 'cancelled'))) {
      return await this.assertPending(id);
    }
    await this.notify(
      record.payerUuid,
      'starbank.request.cancelled',
      `${record.requesterName} ha cancelado su solicitud`,
      `${fmt(record.amount)} · ${record.concept}`,
    );
    return this.toView(await this.load(id), uuid);
  }

  async remind(id: number, uuid: string): Promise<StarBankPaymentRequest> {
    const record = await this.load(id);
    if (record.requesterUuid !== uuid) {
      throw new ForbiddenError(
        ApiErrorCode.BANK_REQUEST_NOT_YOURS,
        'Only the requester can send a reminder',
      );
    }
    if (record.status !== 'pending') {
      return await this.assertPending(id);
    }
    const due = await this.requestRepository.markRemindedIfDue(
      id,
      new Date(Date.now() - REMIND_COOLDOWN_MS),
    );
    if (!due) {
      // Pending was checked above, so a miss means a reminder went out within the hour (or
      // the request was resolved in between, which the re-read below reports).
      const current = await this.load(id);
      if (current.status !== 'pending') return await this.assertPending(id);
      throw new ConflictError(
        ApiErrorCode.BANK_REQUEST_REMIND_TOO_SOON,
        'A reminder was already sent within the last hour',
      );
    }
    await this.notify(
      record.payerUuid,
      'starbank.request.reminder',
      `${record.requesterName} te recuerda ${fmt(record.amount)}`,
      record.concept,
    );
    return this.toView(await this.load(id), uuid);
  }
}
