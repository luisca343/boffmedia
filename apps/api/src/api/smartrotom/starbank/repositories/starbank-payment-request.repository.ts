import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, gte, isNull, lt, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import {
  starBankAccounts,
  starBankPaymentRequests,
} from '@/_db/schema/SmartRotomStarBank';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import {
  IStarbankPaymentRequestRepository,
  NewPaymentRequest,
  PaymentRequestRecord,
} from './interfaces/starbank-payment-request.repository';

type Db = MySql2Database<Record<string, never>>;

@Injectable()
export class StarbankPaymentRequestRepository implements IStarbankPaymentRequestRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async createMany(rows: NewPaymentRequest[]): Promise<number[]> {
    if (rows.length === 0) return [];
    // A single multi-row INSERT is atomic, and consecutive ids start at insertId. With the
    // server's default innodb_autoinc_lock_mode a multi-row INSERT may interleave with
    // another session's, so the ids are read back by group instead of assumed contiguous.
    await this.db.insert(starBankPaymentRequests).values(rows);
    const created = await this.db
      .select({ id: starBankPaymentRequests.id })
      .from(starBankPaymentRequests)
      .where(eq(starBankPaymentRequests.groupId, rows[0].groupId))
      .orderBy(starBankPaymentRequests.id);
    return created.map((row) => row.id);
  }

  /** The SELECT every read shares: the request plus both players' names. */
  private selectRecords(db: Pick<Db, 'select'> = this.db) {
    const payer = alias(rotomUsers, 'payer');
    const requester = alias(rotomUsers, 'requester');
    const query = db
      .select({
        id: starBankPaymentRequests.id,
        groupId: starBankPaymentRequests.groupId,
        requesterAccountId: starBankPaymentRequests.requesterAccountId,
        requesterUuid: starBankAccounts.nameScope,
        requesterName: requester.username,
        payerUuid: starBankPaymentRequests.payerUuid,
        payerName: payer.username,
        amount: starBankPaymentRequests.amount,
        concept: starBankPaymentRequests.concept,
        status: starBankPaymentRequests.status,
        paidTxId: starBankPaymentRequests.paidTxId,
        createdAt: starBankPaymentRequests.createdAt,
        resolvedAt: starBankPaymentRequests.resolvedAt,
        lastRemindedAt: starBankPaymentRequests.lastRemindedAt,
      })
      .from(starBankPaymentRequests)
      .innerJoin(
        starBankAccounts,
        eq(starBankPaymentRequests.requesterAccountId, starBankAccounts.id),
      )
      .innerJoin(payer, eq(starBankPaymentRequests.payerUuid, payer.uuid))
      .innerJoin(requester, eq(starBankAccounts.nameScope, requester.uuid));
    return query;
  }

  async findById(id: number): Promise<PaymentRequestRecord | null> {
    const [row] = await this.selectRecords()
      .where(eq(starBankPaymentRequests.id, id))
      .limit(1);
    return row ?? null;
  }

  async listForUser(
    uuid: string,
    resolvedSince: Date,
    limit: number,
  ): Promise<PaymentRequestRecord[]> {
    return await this.selectRecords()
      .where(
        and(
          or(
            eq(starBankPaymentRequests.payerUuid, uuid),
            eq(starBankAccounts.nameScope, uuid),
          ),
          or(
            eq(starBankPaymentRequests.status, 'pending'),
            gte(starBankPaymentRequests.resolvedAt, resolvedSince),
          ),
        ),
      )
      .orderBy(desc(starBankPaymentRequests.id))
      .limit(limit);
  }

  async settle(
    requestId: number,
    payerUuid: string,
    ledger: (
      tx: DrizzleTx,
      request: PaymentRequestRecord,
    ) => Promise<{ transactionId: number }>,
  ): Promise<{ transactionId: number; replayed: boolean }> {
    return await this.db.transaction(async (tx) => {
      // The lock is taken on the request row alone (a locking read cannot be combined with the
      // names join portably); the names are read after, under the same lock.
      const [locked] = await tx
        .select({
          id: starBankPaymentRequests.id,
          payerUuid: starBankPaymentRequests.payerUuid,
          status: starBankPaymentRequests.status,
          paidTxId: starBankPaymentRequests.paidTxId,
        })
        .from(starBankPaymentRequests)
        .where(eq(starBankPaymentRequests.id, requestId))
        .for('update');
      if (!locked) {
        throw new NotFoundError(
          ApiErrorCode.BANK_REQUEST_NOT_FOUND,
          'Payment request not found',
        );
      }
      if (locked.payerUuid !== payerUuid) {
        throw new ForbiddenError(
          ApiErrorCode.BANK_REQUEST_NOT_YOURS,
          'Only the payer can pay this request',
        );
      }
      // A double press or a retry lands here once the first one committed: same answer, no money.
      if (locked.status === 'paid' && locked.paidTxId !== null) {
        return { transactionId: locked.paidTxId, replayed: true };
      }
      if (locked.status !== 'pending') {
        throw new ConflictError(
          ApiErrorCode.BANK_REQUEST_NOT_PENDING,
          'Payment request is no longer pending',
        );
      }

      const [request] = await this.selectRecords(tx).where(
        eq(starBankPaymentRequests.id, requestId),
      );
      const { transactionId } = await ledger(tx, request);

      await tx
        .update(starBankPaymentRequests)
        .set({
          status: 'paid',
          paidTxId: transactionId,
          resolvedAt: new Date(),
        })
        .where(eq(starBankPaymentRequests.id, requestId));
      return { transactionId, replayed: false };
    });
  }

  async resolveIfPending(
    id: number,
    status: 'declined' | 'cancelled',
  ): Promise<boolean> {
    const [result] = await this.db
      .update(starBankPaymentRequests)
      .set({ status, resolvedAt: new Date() })
      .where(
        and(
          eq(starBankPaymentRequests.id, id),
          eq(starBankPaymentRequests.status, 'pending'),
        ),
      );
    return result.affectedRows === 1;
  }

  async markRemindedIfDue(id: number, notBefore: Date): Promise<boolean> {
    const [result] = await this.db
      .update(starBankPaymentRequests)
      .set({ lastRemindedAt: new Date() })
      .where(
        and(
          eq(starBankPaymentRequests.id, id),
          eq(starBankPaymentRequests.status, 'pending'),
          or(
            isNull(starBankPaymentRequests.lastRemindedAt),
            lt(starBankPaymentRequests.lastRemindedAt, notBefore),
          ),
        ),
      );
    return result.affectedRows === 1;
  }
}
