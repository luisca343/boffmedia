import { asc, eq, inArray } from 'drizzle-orm';
import type { Logger } from 'nestjs-pino';
import {
  starBankAccounts,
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
import { StarbankTransactionRepository } from './starbank-transaction.repository';

describeIntegration('StarbankTransactionRepository (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let repository: StarbankTransactionRepository;
  let source: number;
  let target: number;
  let system: number;

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    const logger = { error: jest.fn() } as unknown as Logger;
    repository = new StarbankTransactionRepository(logger, db);
    const [existingSystem] = await db
      .select({ id: starBankAccounts.id })
      .from(starBankAccounts)
      .where(eq(starBankAccounts.type, AccountType.SYSTEM));
    if (existingSystem) {
      system = existingSystem.id;
    } else {
      const [createdSystem] = await db
        .insert(starBankAccounts)
        .values({ name: 'SYSTEM fixture', type: AccountType.SYSTEM })
        .$returningId();
      system = createdSystem.id;
    }
    const accounts = await db
      .insert(starBankAccounts)
      .values([
        { name: 'First fixture', type: AccountType.MAIN },
        { name: 'Second fixture', type: AccountType.MAIN },
      ])
      .$returningId();
    source = accounts[0].id;
    target = accounts[1].id;
  });

  beforeEach(async () => {
    await db
      .delete(starBankTransactions)
      .where(
        inArray(starBankTransactions.fromAccountId, [source, target, system]),
      );
    await db
      .update(starBankAccounts)
      .set({ balance: 100 })
      .where(inArray(starBankAccounts.id, [source, target]));
    await db
      .update(starBankAccounts)
      .set({ balance: 0 })
      .where(eq(starBankAccounts.id, system));
  });

  afterAll(teardownIntegration);

  const transfer = (
    from: number,
    to: number,
    amount = 10,
    idempotencyKey?: string,
  ) => ({
    from,
    to,
    amount,
    idempotencyKey,
    reason: 'Fixture transfer',
    type: TransactionType.TRANSFERENCIA,
  });
  const balances = () =>
    db
      .select({ balance: starBankAccounts.balance })
      .from(starBankAccounts)
      .where(inArray(starBankAccounts.id, [source, target]))
      .orderBy(asc(starBankAccounts.id));

  it('settles concurrent opposite transfers without losing money', async () => {
    const results = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        repository.create(
          i % 2 === 0 ? transfer(source, target) : transfer(target, source),
        ),
      ),
    );
    expect(results.every((result) => result.success)).toBe(true);
    await expect(balances()).resolves.toEqual([
      { balance: 100 },
      { balance: 100 },
    ]);
    const ledger = await db
      .select()
      .from(starBankTransactions)
      .where(inArray(starBankTransactions.fromAccountId, [source, target]));
    expect(ledger).toHaveLength(12);
  });

  it('returns the original row for concurrent retries and rejects a different payload', async () => {
    const operation = transfer(source, target, 100, 'repeated-transfer');
    const [first, retry] = await Promise.all([
      repository.create(operation),
      repository.create(operation),
    ]);
    expect(first).toMatchObject({
      success: true,
      transactionId: expect.any(Number),
    });
    expect(retry).toEqual(first);
    await expect(
      repository.create({ ...operation, amount: 50 }),
    ).rejects.toMatchObject({
      code: 'BANK_IDEMPOTENCY_CONFLICT',
    });
    await expect(
      repository.create({ ...operation, reason: 'Other transfer' }),
    ).rejects.toMatchObject({
      code: 'BANK_IDEMPOTENCY_CONFLICT',
    });
    await expect(balances()).resolves.toEqual([
      { balance: 0 },
      { balance: 200 },
    ]);
  });

  it('serializes a balance adjustment with a transfer and settles against SYSTEM', async () => {
    const [adjustment, movement] = await Promise.all([
      repository.setBalance(source, 125, 'Fixture adjustment'),
      repository.create(transfer(target, source)),
    ]);
    expect(adjustment).toMatchObject({ success: true, newBalance: 125 });
    expect(movement.success).toBe(true);
    const [{ balance: systemBalance }] = await db
      .select({ balance: starBankAccounts.balance })
      .from(starBankAccounts)
      .where(eq(starBankAccounts.id, system));
    const accounts = await balances();
    expect(accounts[1].balance).toBe(90);
    expect(
      accounts.reduce((sum, account) => sum + account.balance, systemBalance),
    ).toBe(200);
  });

  describe('createInTransaction', () => {
    const mint = (key: string, amount = 10) => ({
      from: system,
      to: source,
      amount,
      idempotencyKey: key,
      reason: 'Fixture mint',
      type: TransactionType.RECOMPENSA,
    });
    const ledgerRows = () =>
      db
        .select()
        .from(starBankTransactions)
        .where(inArray(starBankTransactions.fromAccountId, [system]));
    const systemBalance = async () => {
      const [row] = await db
        .select({ balance: starBankAccounts.balance })
        .from(starBankAccounts)
        .where(eq(starBankAccounts.id, system));
      return row.balance;
    };

    it('leaves balances and ledger unchanged when the outer transaction rolls back', async () => {
      await expect(
        db.transaction(async (tx) => {
          const minted = await repository.createInTransaction(
            tx,
            mint('rollback-mint', 25),
          );
          expect(minted.replayed).toBe(false);
          throw new Error('outer failure');
        }),
      ).rejects.toThrow('outer failure');

      await expect(balances()).resolves.toEqual([
        { balance: 100 },
        { balance: 100 },
      ]);
      expect(await systemBalance()).toBe(0);
      expect(await ledgerRows()).toHaveLength(0);
    });

    it('commits the mint with the outer transaction', async () => {
      const result = await db.transaction((tx) =>
        repository.createInTransaction(tx, mint('commit-mint', 25)),
      );
      expect(result).toEqual({
        transactionId: expect.any(Number),
        replayed: false,
      });
      const [first] = await balances();
      expect(first.balance).toBe(125);
      expect(await systemBalance()).toBe(-25);
    });

    it('reports a replay for the same key in one outer transaction and writes one ledger row', async () => {
      const [first, second] = await db.transaction(async (tx) => [
        await repository.createInTransaction(tx, mint('same-key')),
        await repository.createInTransaction(tx, mint('same-key')),
      ]);
      expect(first.replayed).toBe(false);
      expect(second).toEqual({
        transactionId: first.transactionId,
        replayed: true,
      });
      expect(await ledgerRows()).toHaveLength(1);
      const [firstAccount] = await balances();
      expect(firstAccount.balance).toBe(110);
    });

    it('throws when the ledger write fails instead of returning success false', async () => {
      await expect(
        db.transaction((tx) =>
          repository.createInTransaction(tx, {
            ...mint('too-much', 1000),
            from: source,
            to: target,
          }),
        ),
      ).rejects.toThrow('Insufficient balance');
    });
  });
});
