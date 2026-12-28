import { randomUUID } from 'node:crypto';
import { asc, eq, inArray } from 'drizzle-orm';
import type { Logger } from 'nestjs-pino';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import {
  starBankAccounts,
  starBankTransactions,
  starBankUserAccounts,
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
import { StarbankAccountRepository } from './starbank-account.repository';
import { StarbankMemberRepository } from './starbank-member.repository';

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

  it('concurrent shop retries only charge once and reject changed requests', async () => {
    const key = randomUUID();
    const order = {
      from: source,
      to: system,
      amount: 100,
      type: TransactionType.COMPRA,
      reason: 'shop',
    };
    const settle = (item = 'Ball') =>
      repository.settleShop(key, source, order, ['player', item, 'NPC', 50, 2]);
    const [a, b] = await Promise.all([settle(), settle()]);
    expect(a).toEqual(b);
    expect(a).toMatchObject({
      decision: 'accepted',
      balance: 0,
      transactionId: expect.any(Number),
    });
    await expect(settle('Potion')).rejects.toThrow();
    const rows = await db
      .select()
      .from(starBankTransactions)
      .where(eq(starBankTransactions.fromAccountId, source));
    expect(rows).toHaveLength(1);
  });

  it('a rejected order stays rejected after a later deposit', async () => {
    const key = randomUUID();
    const settle = () =>
      repository.settleShop(
        key,
        source,
        {
          from: source,
          to: system,
          amount: 200,
          type: TransactionType.COMPRA,
          reason: 'shop',
        },
        ['player', 'Ball', 'NPC', 100, 2],
      );
    expect(await settle()).toMatchObject({
      decision: 'rejected',
      balance: 100,
      transactionId: null,
    });
    await db
      .update(starBankAccounts)
      .set({ balance: 500 })
      .where(eq(starBankAccounts.id, source));
    expect(await settle()).toMatchObject({
      decision: 'rejected',
      balance: 500,
      transactionId: null,
    });
  });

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
    // Same ledger row for both; whichever call lost the race says it replayed.
    expect(retry.transactionId).toBe(first.transactionId);
    expect([first.replayed, retry.replayed].filter(Boolean)).toHaveLength(1);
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

  /**
   * S3: the history reads take { limit, before, from, to } and return the ledger
   * id. Rows are inserted directly with fixed dates so the range edges are exact.
   */
  describe('history range and ids', () => {
    const OWNER = randomUUID();
    const STRANGER = randomUUID();
    let owned: number;
    let ownedSecondary: number;
    let strangerAccount: number;
    let counterparty: number;

    const at = (iso: string) => new Date(iso);
    const insertTx = async (
      from: number,
      to: number,
      date: Date,
      reason: string,
    ) => {
      const [row] = await db
        .insert(starBankTransactions)
        .values({
          fromAccountId: from,
          toAccountId: to,
          amount: 1,
          fromBalance: 0,
          toBalance: 1,
          reason,
          type: TransactionType.TRANSFERENCIA,
          date,
        })
        .$returningId();
      return row.id;
    };

    beforeAll(async () => {
      await db.insert(rotomUsers).values([
        { uuid: OWNER, username: `hist-${OWNER.slice(0, 8)}` },
        { uuid: STRANGER, username: `hist-${STRANGER.slice(0, 8)}` },
      ]);
      const accounts = await db
        .insert(starBankAccounts)
        .values([
          { name: 'Hist owner main', type: AccountType.MAIN, nameScope: OWNER },
          {
            name: 'Hist owner savings',
            type: AccountType.SECONDARY,
            nameScope: OWNER,
          },
          {
            name: 'Hist stranger main',
            type: AccountType.MAIN,
            nameScope: STRANGER,
          },
          { name: 'Hist counterparty', type: AccountType.SERVICE },
        ])
        .$returningId();
      [owned, ownedSecondary, strangerAccount, counterparty] = accounts.map(
        (a) => a.id,
      );
      await db.insert(starBankUserAccounts).values([
        { uuid: OWNER, accountId: owned },
        { uuid: OWNER, accountId: ownedSecondary },
        { uuid: STRANGER, accountId: strangerAccount },
      ]);
    });

    afterAll(async () => {
      await db
        .delete(starBankTransactions)
        .where(
          inArray(starBankTransactions.fromAccountId, [
            owned,
            ownedSecondary,
            strangerAccount,
            counterparty,
          ]),
        );
      await db
        .delete(starBankAccounts)
        .where(
          inArray(starBankAccounts.id, [
            owned,
            ownedSecondary,
            strangerAccount,
            counterparty,
          ]),
        );
      await db
        .delete(rotomUsers)
        .where(inArray(rotomUsers.uuid, [OWNER, STRANGER]));
    });

    beforeEach(async () => {
      await db
        .delete(starBankTransactions)
        .where(
          inArray(starBankTransactions.fromAccountId, [
            owned,
            ownedSecondary,
            strangerAccount,
            counterparty,
          ]),
        );
    });

    it('returns the ledger id on every row, newest first by id', async () => {
      const a = await insertTx(
        counterparty,
        owned,
        at('2026-12-01T10:00:00Z'),
        'a',
      );
      const b = await insertTx(
        owned,
        counterparty,
        at('2026-12-01T10:00:00Z'),
        'b',
      );
      const c = await insertTx(
        counterparty,
        owned,
        at('2026-12-01T10:00:00Z'),
        'c',
      );

      const rows = await repository.findByAccountId(owned);

      // Equal timestamps: the id, not the date, decides the order.
      expect(rows.map((r) => r.id)).toEqual([c, b, a]);
      expect(rows.every((r) => Number.isInteger(r.id))).toBe(true);
    });

    it('walks pages with the before cursor without gaps or repeats', async () => {
      const ids: number[] = [];
      for (let i = 0; i < 5; i += 1) {
        ids.push(
          await insertTx(
            counterparty,
            owned,
            at('2026-12-02T00:00:00Z'),
            `p${i}`,
          ),
        );
      }
      const newestFirst = [...ids].reverse();

      const first = await repository.findByAccountId(owned, { limit: 2 });
      const second = await repository.findByAccountId(owned, {
        limit: 2,
        before: first[first.length - 1].id,
      });
      const third = await repository.findByAccountId(owned, {
        limit: 2,
        before: second[second.length - 1].id,
      });

      expect([...first, ...second, ...third].map((r) => r.id)).toEqual(
        newestFirst,
      );
      expect(third).toHaveLength(1);
    });

    it('includes from and excludes to', async () => {
      await insertTx(
        counterparty,
        owned,
        at('2026-11-30T23:59:59Z'),
        'before-from',
      );
      const atFrom = await insertTx(
        counterparty,
        owned,
        at('2026-12-01T00:00:00Z'),
        'at-from',
      );
      const inside = await insertTx(
        counterparty,
        owned,
        at('2026-12-15T12:00:00Z'),
        'inside',
      );
      await insertTx(counterparty, owned, at('2027-01-01T00:00:00Z'), 'at-to');

      const rows = await repository.findByAccountId(owned, {
        from: '2026-12-01T00:00:00Z',
        to: '2027-01-01T00:00:00Z',
      });

      expect(rows.map((r) => r.id)).toEqual([inside, atFrom]);
    });

    it('scopes the per-user read to the owner accounts and carries the range', async () => {
      const mine = await insertTx(
        counterparty,
        owned,
        at('2026-12-03T00:00:00Z'),
        'mine',
      );
      const mineSecondary = await insertTx(
        ownedSecondary,
        owned,
        at('2026-12-04T00:00:00Z'),
        'internal',
      );
      await insertTx(
        counterparty,
        strangerAccount,
        at('2026-12-03T00:00:00Z'),
        'theirs',
      );

      const all = await repository.findByUserUuid(OWNER);
      expect(all.map((r) => r.id)).toEqual([mineSecondary, mine]);

      const ranged = await repository.findByUserUuid(OWNER, {
        from: '2026-12-04T00:00:00Z',
      });
      expect(ranged.map((r) => r.id)).toEqual([mineSecondary]);

      const paged = await repository.findByUserUuid(OWNER, {
        before: mineSecondary,
      });
      expect(paged.map((r) => r.id)).toEqual([mine]);
    });

    it('flags the caller-owned sides on both history reads, linked secondaries included', async () => {
      const internal = await insertTx(
        ownedSecondary,
        owned,
        at('2026-12-04T00:00:00Z'),
        'internal',
      );
      const external = await insertTx(
        counterparty,
        owned,
        at('2026-12-03T00:00:00Z'),
        'external',
      );

      const byUser = await repository.findByUserUuid(OWNER);
      expect(byUser.find((r) => r.id === internal)).toMatchObject({
        fromOwned: true,
        toOwned: true,
      });
      expect(byUser.find((r) => r.id === external)).toMatchObject({
        fromOwned: false,
        toOwned: true,
      });

      const byAccount = await repository.findByAccountId(owned, {}, OWNER);
      expect(byAccount.find((r) => r.id === internal)).toMatchObject({
        fromOwned: true,
        toOwned: true,
      });
      expect(byAccount.find((r) => r.id === external)).toMatchObject({
        fromOwned: false,
        toOwned: true,
      });
    });

    it('does not return another player rows from the per-account read of an owned id', async () => {
      await insertTx(
        counterparty,
        strangerAccount,
        at('2026-12-03T00:00:00Z'),
        'theirs',
      );

      await expect(repository.findByAccountId(owned)).resolves.toEqual([]);
    });
  });

  describe('shared accounts: roles and the daily limit', () => {
    const TITULAR = randomUUID();
    const MEMBER = randomUUID();
    let shared: number;
    let payee: number;
    let members: StarbankMemberRepository;
    let accounts: StarbankAccountRepository;

    const pay = (
      actorUuid: string | undefined,
      amount: number,
      idempotencyKey?: string,
    ) =>
      repository.create({
        from: shared,
        to: payee,
        amount,
        reason: 'Shared fixture',
        type: TransactionType.TRANSFERENCIA,
        idempotencyKey,
        actorUuid,
      });
    const sharedBalance = async () =>
      (
        await db
          .select({ balance: starBankAccounts.balance })
          .from(starBankAccounts)
          .where(eq(starBankAccounts.id, shared))
      )[0].balance;

    beforeAll(async () => {
      members = new StarbankMemberRepository(db);
      accounts = new StarbankAccountRepository(
        { error: jest.fn() } as unknown as Logger,
        db,
      );
      await db.insert(rotomUsers).values([
        { uuid: TITULAR, username: `sh-t-${TITULAR.slice(0, 8)}` },
        { uuid: MEMBER, username: `sh-m-${MEMBER.slice(0, 8)}` },
      ]);
      const created = await db
        .insert(starBankAccounts)
        .values([
          {
            name: 'Shared fixture',
            type: AccountType.SECONDARY,
            nameScope: TITULAR,
          },
          { name: 'Shared payee', type: AccountType.SERVICE },
        ])
        .$returningId();
      [shared, payee] = created.map((a) => a.id);
    });

    beforeEach(async () => {
      await db
        .delete(starBankTransactions)
        .where(inArray(starBankTransactions.fromAccountId, [shared, payee]));
      await db
        .update(starBankAccounts)
        .set({ balance: 1000 })
        .where(eq(starBankAccounts.id, shared));
      await db
        .delete(starBankUserAccounts)
        .where(eq(starBankUserAccounts.accountId, shared));
      await db.insert(starBankUserAccounts).values([
        { uuid: TITULAR, accountId: shared, role: 'TITULAR' },
        { uuid: MEMBER, accountId: shared, role: 'MIEMBRO', dailyLimit: 100 },
      ]);
    });

    afterAll(async () => {
      await db
        .delete(starBankTransactions)
        .where(inArray(starBankTransactions.fromAccountId, [shared, payee]));
      await db
        .delete(starBankAccounts)
        .where(inArray(starBankAccounts.id, [shared, payee]));
      await db
        .delete(rotomUsers)
        .where(inArray(rotomUsers.uuid, [TITULAR, MEMBER]));
    });

    it('lets a Miembro pay within the limit and records who did it', async () => {
      const result = await pay(MEMBER, 60);
      expect(result.success).toBe(true);
      const [row] = await db
        .select({ actorUuid: starBankTransactions.actorUuid })
        .from(starBankTransactions)
        .where(eq(starBankTransactions.id, result.transactionId!));
      expect(row.actorUuid).toBe(MEMBER);
      await expect(sharedBalance()).resolves.toBe(940);
    });

    it("refuses, inside the transaction, a payment that takes the Miembro over today's limit", async () => {
      await pay(MEMBER, 60);
      await expect(pay(MEMBER, 60)).rejects.toMatchObject({
        code: 'BANK_DAILY_LIMIT_EXCEEDED',
      });
      // Nothing moved and nothing was ledgered for the refused payment.
      await expect(sharedBalance()).resolves.toBe(940);
      const ledger = await db
        .select()
        .from(starBankTransactions)
        .where(eq(starBankTransactions.fromAccountId, shared));
      expect(ledger).toHaveLength(1);
    });

    it('never lets concurrent payments by one Miembro add up past the limit', async () => {
      const results = await Promise.allSettled(
        Array.from({ length: 6 }, () => pay(MEMBER, 30)),
      );
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(3);
      const rejected = results.filter((r) => r.status === 'rejected');
      expect(rejected).toHaveLength(3);
      for (const r of rejected) {
        expect((r as PromiseRejectedResult).reason).toMatchObject({
          code: 'BANK_DAILY_LIMIT_EXCEEDED',
        });
      }
      await expect(sharedBalance()).resolves.toBe(910);
    });

    it('does not limit the Titular, nor a transfer the server makes without an actor', async () => {
      expect((await pay(TITULAR, 500)).success).toBe(true);
      const server = await pay(undefined, 200);
      expect(server.success).toBe(true);
      const [row] = await db
        .select({ actorUuid: starBankTransactions.actorUuid })
        .from(starBankTransactions)
        .where(eq(starBankTransactions.id, server.transactionId!));
      expect(row.actorUuid).toBeNull();
    });

    it('applies a changed limit on the next transfer', async () => {
      await expect(pay(MEMBER, 150)).rejects.toMatchObject({
        code: 'BANK_DAILY_LIMIT_EXCEEDED',
      });
      expect(await members.setLimit(shared, MEMBER, 200)).toBe(true);
      expect((await pay(MEMBER, 150)).success).toBe(true);
    });

    it('lets a Miembro with an explicit NULL limit (Sin límite) pay above any amount', async () => {
      expect(await members.setLimit(shared, MEMBER, null)).toBe(true);
      // 800 > the 100 the fixture started with, and two payments add up: no cap applies.
      expect((await pay(MEMBER, 400)).success).toBe(true);
      expect((await pay(MEMBER, 400)).success).toBe(true);
      await expect(sharedBalance()).resolves.toBe(200);
    });

    it('applies the Titular switching a member from NULL to 1000 on the next transfer', async () => {
      await db
        .update(starBankAccounts)
        .set({ balance: 5000 })
        .where(eq(starBankAccounts.id, shared));
      expect(await members.setLimit(shared, MEMBER, null)).toBe(true);
      expect((await pay(MEMBER, 800)).success).toBe(true);

      expect(await members.setLimit(shared, MEMBER, 1000)).toBe(true);
      // 800 already spent today: 800 + 300 > 1000 is refused, 800 + 200 is not.
      await expect(pay(MEMBER, 300)).rejects.toMatchObject({
        code: 'BANK_DAILY_LIMIT_EXCEEDED',
      });
      expect((await pay(MEMBER, 200)).success).toBe(true);
      await expect(sharedBalance()).resolves.toBe(4000);
    });

    it('answers an idempotent retry with the original row even once the limit is used up', async () => {
      const first = await pay(MEMBER, 100, 'shared-retry');
      const retry = await pay(MEMBER, 100, 'shared-retry');
      expect(retry).toEqual({ ...first, replayed: true });
      await expect(sharedBalance()).resolves.toBe(900);
    });

    it('denies a removed Miembro both write and read at once', async () => {
      expect((await pay(MEMBER, 10)).success).toBe(true);
      const own = await accounts.findByUuid(MEMBER);
      expect(own.find((a) => a.id === shared)).toMatchObject({
        role: 'MIEMBRO',
        dailyLimit: 100,
      });

      expect(await members.remove(shared, MEMBER)).toBe(true);

      // Write: refused under the same lock the transfer takes, not by a stale earlier read.
      await expect(pay(MEMBER, 10)).rejects.toMatchObject({
        code: 'BANK_ACCOUNT_NOT_OWNED',
      });
      // Read: the account list, the per-user history and the party check all lose it.
      expect(
        (await accounts.findByUuid(MEMBER)).map((a) => a.id),
      ).not.toContain(shared);
      expect(await repository.findByUserUuid(MEMBER)).toEqual([]);
      const [ledgerRow] = await db
        .select({ id: starBankTransactions.id })
        .from(starBankTransactions)
        .where(eq(starBankTransactions.fromAccountId, shared));
      await expect(
        repository.isPartyToTransaction(ledgerRow.id, MEMBER),
      ).resolves.toBe(false);
      // The Titular still owns it, and only the Titular is "the owner".
      await expect(accounts.findAccountOwnerUuid(shared)).resolves.toBe(
        TITULAR,
      );
    });

    it('shows «por <jugador>» on the shared account history', async () => {
      await pay(MEMBER, 10);
      const rows = await repository.findByAccountId(shared, {}, TITULAR);
      expect(rows[0].actorName).toBe(`sh-m-${MEMBER.slice(0, 8)}`);
    });

    it('keeps a Miembro out of the owner-only reads', async () => {
      await expect(accounts.findAccountOwnerUuid(shared)).resolves.toBe(
        TITULAR,
      );
      const main = await accounts.findById(shared);
      expect(main?.uuid).toBe(TITULAR);
    });
  });
});
