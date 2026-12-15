import { eq, inArray } from 'drizzle-orm';
import type { Logger } from 'nestjs-pino';
import { rotomInventory, rotomUsers } from '@/_db/schema/SmartRotom';
import { rotomPbOwned, rotomPbSaved } from '@/_db/schema/SmartRotomPullbewear';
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
import { AccountType } from '../../starbank/enums/account-type.enum';
import { TransactionType } from '../../starbank/enums/transaction-type.enum';
import { StarbankTransactionRepository } from '../../starbank/repositories/starbank-transaction.repository';
import { PullbewearRepository } from './pullbewear.repository';
import type { PurchaseInput } from './interfaces/pullbewear.repository.interface';

const U1 = '00000000-0000-4000-8000-0000000b0001';
const UUIDS = [U1];

describeIntegration('PullbewearRepository (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let repository: PullbewearRepository;
  let ledger: StarbankTransactionRepository;
  let payer: number;
  let house: number;

  const line = (garmentId: string) => ({
    ownerUuid: U1,
    garmentId,
    origin: 'compra' as const,
    giverUuid: null,
    note: null,
    pricePaid: 10,
    itemType: 'skin:outfit',
    itemData: `skin-${garmentId}`,
    itemId: 'armourers_workshop:skin',
    sourceType: 'pullbewear',
  });

  const input = (garments: string[], orderKey: string): PurchaseInput => ({
    orderKey,
    lines: garments.map(line),
  });

  /** The real ledger charge, the way the Pull&Bewear service runs it inside the purchase transaction. */
  const chargeOf =
    (amount: number, idempotencyKey: string) =>
    (tx: Parameters<Parameters<PullbewearRepository['purchase']>[1]>[0]) =>
      ledger.createInTransaction(tx, {
        from: payer,
        to: house,
        amount,
        type: TransactionType.COMPRA,
        reason: 'Pull&Bewear fixture',
        idempotencyKey,
      });

  const counts = async () => {
    const ledgerRows = await db
      .select({ id: starBankTransactions.id })
      .from(starBankTransactions)
      .where(eq(starBankTransactions.fromAccountId, payer));
    const inventory = await db
      .select()
      .from(rotomInventory)
      .where(eq(rotomInventory.uuid, U1));
    const owned = await db
      .select()
      .from(rotomPbOwned)
      .where(eq(rotomPbOwned.uuid, U1));
    return { ledgerRows, inventory, owned };
  };

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    const logger = { error: jest.fn() } as unknown as Logger;
    repository = new PullbewearRepository(db as never);
    ledger = new StarbankTransactionRepository(logger, db as never);
    await db
      .insert(rotomUsers)
      .values(UUIDS.map((uuid, i) => ({ uuid, username: `pb-db-${i}` })))
      .onDuplicateKeyUpdate({ set: { username: 'pb-db' } });
    const accounts = await db
      .insert(starBankAccounts)
      .values([
        { name: 'PB payer fixture', type: AccountType.MAIN },
        { name: 'PB house fixture', type: AccountType.MAIN },
      ])
      .$returningId();
    payer = accounts[0].id;
    house = accounts[1].id;
  });

  beforeEach(async () => {
    await db
      .delete(starBankTransactions)
      .where(inArray(starBankTransactions.fromAccountId, [payer, house]));
    await db.delete(rotomPbSaved).where(inArray(rotomPbSaved.uuid, UUIDS));
    await db.delete(rotomPbOwned).where(inArray(rotomPbOwned.uuid, UUIDS));
    await db.delete(rotomInventory).where(inArray(rotomInventory.uuid, UUIDS));
    await db
      .update(starBankAccounts)
      .set({ balance: 100 })
      .where(eq(starBankAccounts.id, payer));
    await db
      .update(starBankAccounts)
      .set({ balance: 0 })
      .where(eq(starBankAccounts.id, house));
  });

  afterAll(async () => {
    await db
      .delete(starBankTransactions)
      .where(inArray(starBankTransactions.fromAccountId, [payer, house]));
    await db.delete(rotomPbSaved).where(inArray(rotomPbSaved.uuid, UUIDS));
    await db.delete(rotomPbOwned).where(inArray(rotomPbOwned.uuid, UUIDS));
    await db.delete(rotomInventory).where(inArray(rotomInventory.uuid, UUIDS));
    await db
      .delete(starBankAccounts)
      .where(inArray(starBankAccounts.id, [payer, house]));
    await db.delete(rotomUsers).where(inArray(rotomUsers.uuid, UUIDS));
    await teardownIntegration();
  });

  it('a second insert of the same (uuid, garment_id) is ER_DUP_ENTRY', async () => {
    const row = {
      uuid: U1,
      garmentId: 'g-dup',
      origin: 'compra' as const,
      orderKey: 'order-dup',
    };
    await db.insert(rotomPbOwned).values(row);

    const failure = await db
      .insert(rotomPbOwned)
      .values(row)
      .then(
        () => null,
        (error: { code?: string; cause?: { code?: string } }) => error,
      );

    expect(failure?.cause?.code ?? failure?.code).toBe('ER_DUP_ENTRY');
  });

  it('a purchase writes 1 ledger row, N delivery rows and N ownership rows', async () => {
    const result = await repository.purchase(
      input(['g-a', 'g-b'], 'order-ok'),
      chargeOf(20, 'pb-key-ok'),
    );

    expect(result).toMatchObject({ replayed: false });
    const { ledgerRows, inventory, owned } = await counts();
    expect(ledgerRows).toHaveLength(1);
    expect(inventory).toHaveLength(2);
    expect(inventory).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          itemId: 'armourers_workshop:skin',
          itemType: 'skin:outfit',
          sourceType: 'pullbewear',
          amount: 1,
        }),
      ]),
    );
    expect(owned.map((o) => o.garmentId).sort()).toEqual(['g-a', 'g-b']);
    expect(owned.every((o) => o.txId === ledgerRows[0].id)).toBe(true);
    expect(
      await repository.ownedAmong([{ uuid: U1, garmentId: 'g-a' }]),
    ).toHaveLength(1);
    expect(await repository.findWardrobe(U1)).toHaveLength(2);
    expect(await repository.findOrder(U1, 'order-ok')).toHaveLength(2);
  });

  it('insufficient balance leaves zero rows in ledger, inventory and owned', async () => {
    await expect(
      repository.purchase(
        input(['g-a'], 'order-poor'),
        chargeOf(500, 'pb-key-poor'),
      ),
    ).rejects.toThrow();

    const { ledgerRows, inventory, owned } = await counts();
    expect(ledgerRows).toHaveLength(0);
    expect(inventory).toHaveLength(0);
    expect(owned).toHaveLength(0);
  });

  it('a forced duplicate rolls back the ledger and the delivery rows too', async () => {
    await db.insert(rotomPbOwned).values({
      uuid: U1,
      garmentId: 'g-b',
      origin: 'compra',
      orderKey: 'order-before',
    });

    await expect(
      repository.purchase(
        input(['g-a', 'g-b'], 'order-dup'),
        chargeOf(20, 'pb-key-dup'),
      ),
    ).rejects.toBeDefined();

    const { ledgerRows, inventory, owned } = await counts();
    expect(ledgerRows).toHaveLength(0);
    expect(inventory).toHaveLength(0);
    expect(owned.map((o) => o.garmentId)).toEqual(['g-b']);
  });

  it('the same idempotency key twice yields one ledger row', async () => {
    const first = await repository.purchase(
      input(['g-a'], 'order-key'),
      chargeOf(10, 'pb-key-same'),
    );
    const second = await repository.purchase(
      input(['g-a'], 'order-key'),
      chargeOf(10, 'pb-key-same'),
    );

    expect(first).toMatchObject({ replayed: false });
    expect(second).toMatchObject({ replayed: true });
    const { ledgerRows, inventory, owned } = await counts();
    expect(ledgerRows).toHaveLength(1);
    expect(inventory).toHaveLength(1);
    expect(owned).toHaveLength(1);
  });

  it('saving twice keeps one row; unsaving twice is a no-op', async () => {
    await repository.save(U1, 'luffy-torso');
    await repository.save(U1, 'luffy-torso');
    await repository.save(U1, 'luffy-cabeza');
    const list = await repository.listSaved(U1);
    expect(list.map((r) => r.garmentId).sort()).toEqual([
      'luffy-cabeza',
      'luffy-torso',
    ]);
    await repository.unsave(U1, 'luffy-torso');
    await repository.unsave(U1, 'luffy-torso');
    expect((await repository.listSaved(U1)).map((r) => r.garmentId)).toEqual([
      'luffy-cabeza',
    ]);
  });
});
