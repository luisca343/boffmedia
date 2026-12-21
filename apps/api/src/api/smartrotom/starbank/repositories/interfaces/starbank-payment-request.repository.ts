import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';

export type PaymentRequestStatus =
  | 'pending'
  | 'paid'
  | 'declined'
  | 'cancelled';

/** One request row joined with both players' names. uuids stay server-side. */
export interface PaymentRequestRecord {
  id: number;
  groupId: string;
  requesterAccountId: number;
  requesterUuid: string;
  requesterName: string;
  payerUuid: string;
  payerName: string;
  amount: number;
  concept: string;
  status: PaymentRequestStatus;
  paidTxId: number | null;
  createdAt: Date;
  resolvedAt: Date | null;
  lastRemindedAt: Date | null;
}

export interface NewPaymentRequest {
  groupId: string;
  requesterAccountId: number;
  payerUuid: string;
  amount: number;
  concept: string;
}

export interface IStarbankPaymentRequestRepository {
  /** Inserts every row in ONE statement, so a group exists whole or not at all. Returns the ids. */
  createMany(rows: NewPaymentRequest[]): Promise<number[]>;
  findById(id: number): Promise<PaymentRequestRecord | null>;
  /**
   * Requests the player sent or received: every pending one, plus those resolved since
   * `resolvedSince`, newest first.
   */
  listForUser(
    uuid: string,
    resolvedSince: Date,
    limit: number,
  ): Promise<PaymentRequestRecord[]>;
  /**
   * Pays a request in ONE database transaction: locks the row (FOR UPDATE), checks the caller is
   * its payer and it is pending, runs `ledger` on the same transaction (the money transfer), then
   * marks the row paid with the ledger id. A second call after it was paid returns the original
   * ledger id with `replayed: true` and moves nothing. If `ledger` throws, everything rolls back.
   */
  settle(
    requestId: number,
    payerUuid: string,
    ledger: (
      tx: DrizzleTx,
      request: PaymentRequestRecord,
    ) => Promise<{ transactionId: number }>,
  ): Promise<{ transactionId: number; replayed: boolean }>;
  /** pending -> `status`, only when still pending. False when it was no longer pending. */
  resolveIfPending(
    id: number,
    status: 'declined' | 'cancelled',
  ): Promise<boolean>;
  /**
   * Stamps `last_reminded_at = now` only if the request is pending and was not reminded since
   * `notBefore`. One conditional UPDATE, so two simultaneous presses send one reminder.
   */
  markRemindedIfDue(id: number, notBefore: Date): Promise<boolean>;
}
