import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import type { Logger } from 'nestjs-pino';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import {
  starBankAccounts,
  starBankPaymentRequests,
  starBankTransactions,
} from '@/_db/schema/SmartRotomStarBank';
import {
  describeIntegration,
  getIntegrationDatabase,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';
import { AccountType } from '../enums/account-type.enum';
import { TransactionType } from '../enums/transaction-type.enum';
import { StarbankPaymentRequestRepository } from './starbank-payment-request.repository';
import { StarbankTransactionRepository } from './starbank-transaction.repository';

// Needs migration 0012 (starbank_payment_requests) applied on the test database.
describeIntegration('StarbankPaymentRequestRepository (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let requests: StarbankPaymentRequestRepository;
  let ledger: StarbankTransactionRepository;
  const requesterUuid = randomUUID();
  const payerUuid = randomUUID();
  let requesterAccount: number;
  let payerAccount: number;

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    requests = new StarbankPaymentRequestRepository(db);
    ledger = new StarbankTransactionRepository(
      { error: jest.fn() } as unknown as Logger,
      db,
    );
    await db.insert(rotomUsers).values([
      { uuid: requesterUuid, username: 'ReqFixture' },
      { uuid: payerUuid, username: 'PayFixture' },
    ]);
    const accounts = await db
      .insert(starBankAccounts)
      .values([
        {
          name: 'ReqFixture',
          type: AccountType.MAIN,
          nameScope: requesterUuid,
        },
        { name: 'PayFixture', type: AccountType.MAIN, nameScope: payerUuid },
      ])
      .$returningId();
    requesterAccount = accounts[0].id;
    payerAccount = accounts[1].id;
  });

  beforeEach(async () => {
    await db
      .delete(starBankPaymentRequests)
      .where(eq(starBankPaymentRequests.payerUuid, payerUuid));
    await db
      .delete(starBankTransactions)
      .where(inArray(starBankTransactions.fromAccountId, [payerAccount]));
    await db
      .update(starBankAccounts)
      .set({ balance: 1000 })
      .where(eq(starBankAccounts.id, payerAccount));
    await db
      .update(starBankAccounts)
      .set({ balance: 0 })
      .where(eq(starBankAccounts.id, requesterAccount));
  });

  afterAll(async () => {
    await db
      .delete(starBankAccounts)
      .where(inArray(starBankAccounts.id, [requesterAccount, payerAccount]));
    await db
      .delete(rotomUsers)
      .where(inArray(rotomUsers.uuid, [requesterUuid, payerUuid]));
    await teardownIntegration();
  });

  const createOne = async (amount = 300) => {
    const [id] = await requests.createMany([
      {
        groupId: randomUUID(),
        requesterAccountId: requesterAccount,
        payerUuid,
        amount,
        concept: 'Fixture request',
      },
    ]);
    return id;
  };

  const pay = (id: number) =>
    requests.settle(id, payerUuid, async (tx, request) =>
      ledger.createInTransaction(tx, {
        from: payerAccount,
        to: request.requesterAccountId,
        amount: request.amount,
        reason: request.concept,
        type: TransactionType.TRANSFERENCIA,
        idempotencyKey: `request:${request.id}`,
      }),
    );

  const balances = async () => {
    const rows = await db
      .select({ id: starBankAccounts.id, balance: starBankAccounts.balance })
      .from(starBankAccounts)
      .where(inArray(starBankAccounts.id, [requesterAccount, payerAccount]));
    return Object.fromEntries(rows.map((row) => [row.id, row.balance]));
  };

  it('moves money once when the same request is paid concurrently', async () => {
    const id = await createOne(300);

    const results = await Promise.all([pay(id), pay(id), pay(id)]);

    expect(results.filter((result) => !result.replayed)).toHaveLength(1);
    expect(new Set(results.map((result) => result.transactionId)).size).toBe(1);
    await expect(balances()).resolves.toEqual({
      [requesterAccount]: 300,
      [payerAccount]: 700,
    });
    const record = await requests.findById(id);
    expect(record).toMatchObject({
      status: 'paid',
      paidTxId: results[0].transactionId,
      requesterUuid,
      payerName: 'PayFixture',
    });
  });

  it('rolls the request back to pending when the transfer fails', async () => {
    const id = await createOne(5000);
    await expect(pay(id)).rejects.toThrow();
    expect((await requests.findById(id))?.status).toBe('pending');
    await expect(balances()).resolves.toEqual({
      [requesterAccount]: 0,
      [payerAccount]: 1000,
    });
  });

  it('refuses a payer who is not the addressee and a request that was cancelled', async () => {
    const id = await createOne();
    await expect(
      requests.settle(id, requesterUuid, async () => ({ transactionId: 0 })),
    ).rejects.toMatchObject({ code: 'BANK_REQUEST_NOT_YOURS' });
    expect(await requests.resolveIfPending(id, 'cancelled')).toBe(true);
    expect(await requests.resolveIfPending(id, 'declined')).toBe(false);
    await expect(pay(id)).rejects.toMatchObject({
      code: 'BANK_REQUEST_NOT_PENDING',
    });
  });

  it('sends one reminder per hour, decided by a single conditional update', async () => {
    const id = await createOne();
    const hourAgo = () => new Date(Date.now() - 60 * 60 * 1000);
    const attempts = await Promise.all([
      requests.markRemindedIfDue(id, hourAgo()),
      requests.markRemindedIfDue(id, hourAgo()),
    ]);
    expect(attempts.filter(Boolean)).toHaveLength(1);
    expect(await requests.markRemindedIfDue(id, hourAgo())).toBe(false);
  });
});
