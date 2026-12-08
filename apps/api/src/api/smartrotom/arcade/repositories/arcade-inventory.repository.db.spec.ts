import { and, eq, inArray } from 'drizzle-orm';
import {
  describeIntegration,
  getIntegrationDatabase,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';
import { rotomInventory, rotomUsers } from '@/_db/schema/SmartRotom';
import { ArcadeInventoryRepository } from './arcade-inventory.repository';

const U1 = '00000000-0000-4000-8000-0000000b0001';
const U2 = '00000000-0000-4000-8000-0000000b0002';
const UUIDS = [U1, U2];
const BOX = 'trainer_box';

const logger = { log: jest.fn(), error: jest.fn(), warn: jest.fn() };

const grant = (uuid: string, overrides: Record<string, unknown> = {}) => ({
  uuid,
  itemId: 'pixelmon:master_ball',
  itemType: 'lootbox_item',
  amount: 1,
  sourceType: 'arcade',
  used: 0,
  rarity: 'rare' as const,
  ...overrides,
});

describeIntegration('ArcadeInventoryRepository (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let repository: ArcadeInventoryRepository;

  const rowsOf = (uuid: string, itemId: string) =>
    db
      .select()
      .from(rotomInventory)
      .where(and(eq(rotomInventory.uuid, uuid), eq(rotomInventory.itemId, itemId)));

  const seedBox = (uuid: string, amount: number, used = 0) =>
    db.insert(rotomInventory).values({
      uuid,
      itemId: BOX,
      itemType: 'lootbox',
      amount,
      used,
      sourceType: 'arcade',
    });

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    repository = new ArcadeInventoryRepository(logger as never, db as never);
    await db
      .insert(rotomUsers)
      .values(UUIDS.map((uuid, i) => ({ uuid, username: `arcade-inv-${i}` })))
      .onDuplicateKeyUpdate({ set: { username: 'arcade-inv' } });
  });

  beforeEach(async () => {
    await db.delete(rotomInventory).where(inArray(rotomInventory.uuid, UUIDS));
  });

  afterAll(async () => {
    await db.delete(rotomInventory).where(inArray(rotomInventory.uuid, UUIDS));
    await db.delete(rotomUsers).where(inArray(rotomUsers.uuid, UUIDS));
    await teardownIntegration();
  });

  it('openBox spends across two partly used rows and inserts the grant', async () => {
    await seedBox(U1, 1, 1); // spent
    await seedBox(U1, 1); // 1 left
    await seedBox(U1, 2, 1); // 1 left

    const first = await repository.openBox(U1, BOX, grant(U1));
    expect(first.remaining).toBe(1);
    expect(first.item.itemId).toBe('pixelmon:master_ball');

    const second = await repository.openBox(U1, BOX, grant(U1));
    expect(second.remaining).toBe(0);

    const boxes = await rowsOf(U1, BOX);
    expect(boxes.reduce((n, r) => n + ((r.amount ?? 0) - (r.used ?? 0)), 0)).toBe(
      0,
    );
    expect(await rowsOf(U1, 'pixelmon:master_ball')).toHaveLength(2);
  });

  it('a failing grant insert keeps the box', async () => {
    await seedBox(U1, 1);

    await expect(
      // item_type is varchar(32): strict mode rejects the insert.
      repository.openBox(U1, BOX, grant(U1, { itemType: 'x'.repeat(64) })),
    ).rejects.toThrow();

    const [box] = await rowsOf(U1, BOX);
    expect(box.used).toBe(0);
    expect(await rowsOf(U1, 'pixelmon:master_ball')).toHaveLength(0);
  });

  it('owning none answers a generic 409 and inserts nothing', async () => {
    await expect(repository.openBox(U2, BOX, grant(U2))).rejects.toMatchObject({
      status: 409,
    });
    expect(await rowsOf(U2, 'pixelmon:master_ball')).toHaveLength(0);
  });

  it('consumeItem keeps its public behaviour (NotFound with none, Conflict when short)', async () => {
    await expect(repository.consumeItem(U2, BOX, 1)).rejects.toMatchObject({
      status: 404,
    });

    await seedBox(U2, 1);
    await expect(repository.consumeItem(U2, BOX, 2)).rejects.toMatchObject({
      status: 409,
    });

    const spent = await repository.consumeItem(U2, BOX, 1);
    expect((spent as unknown as { remainingAmount: number }).remainingAmount).toBe(
      0,
    );
  });
});
