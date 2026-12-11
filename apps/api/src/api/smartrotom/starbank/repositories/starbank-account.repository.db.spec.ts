import { randomUUID } from 'node:crypto';
import { eq, inArray, or } from 'drizzle-orm';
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
import { StarbankAccountRepository } from './starbank-account.repository';
import { StarbankTransactionRepository } from './starbank-transaction.repository';

/**
 * S9 (per-owner account names) and S1 (recipient search) against a real MySQL,
 * because both rest on a database guarantee: the composite UNIQUE
 * (name_scope, type, name) and the join that keeps house and secondary accounts
 * out of the picker. Needs migration 0011 applied, which `runMigrations` does.
 */
describeIntegration('StarbankAccountRepository (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let repository: StarbankAccountRepository;
  let transactions: StarbankTransactionRepository;

  // Unique per run, so rows left by other suites never match the prefix.
  const RUN = randomUUID().slice(0, 6);
  const players: { uuid: string; name: string }[] = [];
  const houseNames: string[] = [];

  const newPlayer = async (name: string) => {
    const uuid = randomUUID();
    await db.insert(rotomUsers).values({ uuid, username: name });
    players.push({ uuid, name });
    return uuid;
  };

  const createFor = (
    uuid: string,
    name: string,
    type: AccountType = AccountType.SECONDARY,
  ) => repository.create({ uuid, name, type });

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    const logger = { error: jest.fn(), log: jest.fn() } as unknown as Logger;
    repository = new StarbankAccountRepository(logger, db);
    transactions = new StarbankTransactionRepository(logger, db);
  });

  afterAll(async () => {
    const uuids = players.map((p) => p.uuid);
    if (uuids.length > 0) {
      const links = await db
        .select({ accountId: starBankUserAccounts.accountId })
        .from(starBankUserAccounts)
        .where(inArray(starBankUserAccounts.uuid, uuids));
      if (links.length > 0) {
        await db.delete(starBankAccounts).where(
          inArray(
            starBankAccounts.id,
            links.map((l) => l.accountId),
          ),
        );
      }
      await db.delete(rotomUsers).where(inArray(rotomUsers.uuid, uuids));
    }
    if (houseNames.length > 0) {
      await db
        .delete(starBankAccounts)
        .where(inArray(starBankAccounts.name, houseNames));
    }
    await teardownIntegration();
  });

  describe('per-owner account names (S9)', () => {
    it('lets two different players both own "Ahorros"', async () => {
      const a = await newPlayer(`own-a-${RUN}`);
      const b = await newPlayer(`own-b-${RUN}`);

      const first = await createFor(a, 'Ahorros');
      const second = await createFor(b, 'Ahorros');

      expect(first.id).not.toBe(second.id);
      const [row] = await db
        .select({ nameScope: starBankAccounts.nameScope })
        .from(starBankAccounts)
        .where(eq(starBankAccounts.id, first.id));
      expect(row.nameScope).toBe(a);
    });

    it('refuses a second account with the same name for the same owner, ignoring case', async () => {
      const owner = await newPlayer(`dup-${RUN}`);
      await createFor(owner, 'Viajes');

      await expect(createFor(owner, 'viajes')).rejects.toMatchObject({
        code: 'BANK_ACCOUNT_NAME_TAKEN',
        statusCode: 409,
      });
    });

    it('creates the account and its owner link together or not at all', async () => {
      const owner = await newPlayer(`atomic-${RUN}`);
      await createFor(owner, 'Atomica');
      await expect(createFor(owner, 'Atomica')).rejects.toMatchObject({
        code: 'BANK_ACCOUNT_NAME_TAKEN',
      });

      const links = await db
        .select({ accountId: starBankUserAccounts.accountId })
        .from(starBankUserAccounts)
        .where(eq(starBankUserAccounts.uuid, owner));
      // One account, one link: the failed insert left no orphan row behind.
      expect(links).toHaveLength(1);
    });

    it('refuses renaming onto another of the owner accounts and allows a free name', async () => {
      const owner = await newPlayer(`rename-${RUN}`);
      const one = await createFor(owner, 'Uno');
      await createFor(owner, 'Dos');

      await expect(
        repository.updateAccountDetails(one.id, { name: 'DOS' }),
      ).rejects.toMatchObject({ code: 'BANK_ACCOUNT_NAME_TAKEN' });

      await repository.updateAccountDetails(one.id, { name: 'Tres' });
      await expect(repository.findById(one.id)).resolves.toMatchObject({
        name: 'Tres',
      });
    });

    it('lets one owner keep a MAIN and a SECONDARY with the same name (type is part of the key)', async () => {
      const owner = await newPlayer(`types-${RUN}`);
      await createFor(owner, 'Mismo', AccountType.MAIN);

      await expect(
        createFor(owner, 'Mismo', AccountType.SECONDARY),
      ).resolves.toMatchObject({ name: 'Mismo' });
    });

    it('keeps house accounts singleton by (type, name)', async () => {
      const name = `House ${RUN}`;
      houseNames.push(name);
      await repository.createOwnerlessAccount(name, AccountType.SERVICE);

      await expect(
        repository.createOwnerlessAccount(name, AccountType.SERVICE),
      ).rejects.toBeDefined();
      // Another type with the same name is a different house account.
      await expect(
        repository.createOwnerlessAccount(name, AccountType.GOVERNMENT),
      ).resolves.toEqual(expect.any(Number));
    });
  });

  describe('searchRecipients (S1)', () => {
    const search = (q: string, exclude: string, limit?: number) =>
      repository.searchRecipients(q, exclude, limit);

    it('finds MAIN accounts by name prefix, case-insensitively, and never the caller', async () => {
      const prefix = `srch${RUN}`;
      const caller = await newPlayer(`${prefix}-caller`);
      const friend = await newPlayer(`${prefix}-friend`);
      const callerMain = await createFor(
        caller,
        `${prefix}-caller`,
        AccountType.MAIN,
      );
      const friendMain = await createFor(
        friend,
        `${prefix}-friend`,
        AccountType.MAIN,
      );

      const found = await search(prefix.toUpperCase(), caller);

      expect(found).toEqual([
        {
          uuid: friend,
          name: `${prefix}-friend`,
          accountId: friendMain.id,
          lastSeenAt: null,
        },
      ]);
      expect(found.map((f) => f.accountId)).not.toContain(callerMain.id);
    });

    it('ignores secondary accounts, house accounts and players without a MAIN account', async () => {
      const prefix = `skip${RUN}`;
      const caller = await newPlayer(`${prefix}-caller`);
      const onlySecondary = await newPlayer(`${prefix}-sec`);
      await newPlayer(`${prefix}-nobank`);
      await createFor(onlySecondary, `${prefix}-sec`, AccountType.SECONDARY);
      const houseName = `${prefix}-house`;
      houseNames.push(houseName);
      await repository.createOwnerlessAccount(houseName, AccountType.SERVICE);

      await expect(search(prefix, caller)).resolves.toEqual([]);
    });

    it('caps the result at 10 and orders by name', async () => {
      const prefix = `cap${RUN}`;
      const caller = await newPlayer(`${prefix}-caller`);
      for (let i = 0; i < 12; i += 1) {
        const uuid = await newPlayer(
          `${prefix}-p${String(i).padStart(2, '0')}`,
        );
        await createFor(uuid, `${prefix}-p${i}`, AccountType.MAIN);
      }

      const found = await search(prefix, caller);

      expect(found).toHaveLength(10);
      const names = found.map((f) => f.name);
      expect(names).toEqual([...names].sort());
    });

    it('treats % and _ as plain characters, not wildcards', async () => {
      const prefix = `wild${RUN}`;
      const caller = await newPlayer(`${prefix}-caller`);
      const literal = await newPlayer(`${prefix}_x`);
      const other = await newPlayer(`${prefix}ax`);
      await createFor(literal, `${prefix}_x`, AccountType.MAIN);
      await createFor(other, `${prefix}ax`, AccountType.MAIN);

      const underscore = await search(`${prefix}_`, caller);
      expect(underscore.map((f) => f.name)).toEqual([`${prefix}_x`]);
      await expect(search(`${prefix}%`, caller)).resolves.toEqual([]);
    });

    it('returns the last-seen stamp of a player who has disconnected', async () => {
      const prefix = `seen${RUN}`;
      const caller = await newPlayer(`${prefix}-caller`);
      const player = await newPlayer(`${prefix}-p`);
      await createFor(player, `${prefix}-p`, AccountType.MAIN);
      const stamp = new Date('2026-12-10T08:30:00.000Z');
      await db
        .update(rotomUsers)
        .set({ lastSeenAt: stamp })
        .where(eq(rotomUsers.uuid, player));

      const [found] = await search(prefix, caller);

      expect(found.lastSeenAt?.toISOString()).toBe(stamp.toISOString());
    });
  });

  describe('archiving a secondary account (S5)', () => {
    const fund = (accountId: number, balance: number) =>
      db
        .update(starBankAccounts)
        .set({ balance })
        .where(eq(starBankAccounts.id, accountId));

    // The same sweep the service passes: the ordinary in-transaction ledger write.
    const sweepTo =
      (from: number, to: number) =>
      async (
        tx: Parameters<typeof transactions.createInTransaction>[0],
        locked: { balance: number; name: string },
      ) => {
        await transactions.createInTransaction(tx, {
          from,
          to,
          amount: locked.balance,
          reason: `Cierre de «${locked.name}»`,
          type: TransactionType.TRANSFERENCIA,
          idempotencyKey: `archive:${from}`,
        });
      };

    const balanceOf = async (id: number) =>
      (
        await db
          .select({ balance: starBankAccounts.balance })
          .from(starBankAccounts)
          .where(eq(starBankAccounts.id, id))
      )[0].balance;

    const archivedAtOf = async (id: number) =>
      (
        await db
          .select({ at: starBankAccounts.archivedAt })
          .from(starBankAccounts)
          .where(eq(starBankAccounts.id, id))
      )[0].at;

    it('sweeps the whole balance to MAIN, ledgers it and marks the account archived', async () => {
      const owner = await newPlayer(`arch-ok-${RUN}`);
      const main = await createFor(owner, `arch-ok-${RUN}`, AccountType.MAIN);
      const savings = await createFor(owner, 'Ahorros');
      await fund(savings.id, 700);
      await fund(main.id, 50);

      await repository.archiveSecondary(
        savings.id,
        main.id,
        sweepTo(savings.id, main.id),
      );

      expect(await balanceOf(savings.id)).toBe(0);
      expect(await balanceOf(main.id)).toBe(750);
      expect(await archivedAtOf(savings.id)).not.toBeNull();
      const [row] = await db
        .select()
        .from(starBankTransactions)
        .where(eq(starBankTransactions.fromAccountId, savings.id));
      expect(row).toMatchObject({
        toAccountId: main.id,
        amount: 700,
        reason: 'Cierre de «Ahorros»',
      });
    });

    it('archives an empty account without moving money or writing a ledger row', async () => {
      const owner = await newPlayer(`arch-empty-${RUN}`);
      const main = await createFor(
        owner,
        `arch-empty-${RUN}`,
        AccountType.MAIN,
      );
      const empty = await createFor(owner, 'Vacia');
      const sweep = jest.fn();

      await repository.archiveSecondary(empty.id, main.id, sweep);

      expect(sweep).not.toHaveBeenCalled();
      expect(await archivedAtOf(empty.id)).not.toBeNull();
    });

    it('rolls the sweep back when the archive cannot finish (atomic)', async () => {
      const owner = await newPlayer(`arch-atomic-${RUN}`);
      const main = await createFor(
        owner,
        `arch-atomic-${RUN}`,
        AccountType.MAIN,
      );
      const savings = await createFor(owner, 'Atomica');
      await fund(savings.id, 300);

      await expect(
        repository.archiveSecondary(savings.id, main.id, async (tx, locked) => {
          await sweepTo(savings.id, main.id)(tx, locked);
          throw new Error('boom after the sweep');
        }),
      ).rejects.toThrow('boom after the sweep');

      expect(await balanceOf(savings.id)).toBe(300);
      expect(await balanceOf(main.id)).toBe(0);
      expect(await archivedAtOf(savings.id)).toBeNull();
      const rows = await db
        .select({ id: starBankTransactions.id })
        .from(starBankTransactions)
        .where(
          or(
            eq(starBankTransactions.fromAccountId, savings.id),
            eq(starBankTransactions.toAccountId, savings.id),
          ),
        );
      expect(rows).toHaveLength(0);
    });

    it('refuses a second archive, and refuses MAIN', async () => {
      const owner = await newPlayer(`arch-twice-${RUN}`);
      const main = await createFor(
        owner,
        `arch-twice-${RUN}`,
        AccountType.MAIN,
      );
      const savings = await createFor(owner, 'Dos veces');
      await repository.archiveSecondary(savings.id, main.id, jest.fn());

      await expect(
        repository.archiveSecondary(savings.id, main.id, jest.fn()),
      ).rejects.toMatchObject({
        code: 'BANK_ACCOUNT_ARCHIVED',
        statusCode: 409,
      });
      await expect(
        repository.archiveSecondary(main.id, main.id, jest.fn()),
      ).rejects.toMatchObject({ code: 'BANK_ACCOUNT_NOT_ARCHIVABLE' });
    });

    it('refuses transfers to an archived account and leaves both balances alone', async () => {
      const owner = await newPlayer(`arch-dest-${RUN}`);
      const main = await createFor(owner, `arch-dest-${RUN}`, AccountType.MAIN);
      const savings = await createFor(owner, 'Cerrada');
      await repository.archiveSecondary(savings.id, main.id, jest.fn());
      await fund(main.id, 100);

      await expect(
        transactions.create({
          from: main.id,
          to: savings.id,
          amount: 10,
          reason: 'x',
          type: TransactionType.TRANSFERENCIA,
        }),
      ).rejects.toMatchObject({ code: 'BANK_ACCOUNT_ARCHIVED' });

      expect(await balanceOf(main.id)).toBe(100);
      expect(await balanceOf(savings.id)).toBe(0);
    });

    it('hides archived accounts from the owner list, refuses a rename, and keeps the name reserved', async () => {
      const owner = await newPlayer(`arch-list-${RUN}`);
      const main = await createFor(owner, `arch-list-${RUN}`, AccountType.MAIN);
      const savings = await createFor(owner, 'Oculta');
      await repository.archiveSecondary(savings.id, main.id, jest.fn());

      const visible = await repository.findByUuid(owner);
      expect(visible.map((a) => a.id)).toEqual([main.id]);
      await expect(
        repository.updateAccountDetails(savings.id, { name: 'Otra' }),
      ).rejects.toMatchObject({ code: 'BANK_ACCOUNT_ARCHIVED' });
      await expect(createFor(owner, 'oculta')).rejects.toMatchObject({
        code: 'BANK_ACCOUNT_NAME_TAKEN',
      });
    });
  });
});
