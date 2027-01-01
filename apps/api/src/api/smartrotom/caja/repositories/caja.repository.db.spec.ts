import { eq, inArray } from 'drizzle-orm';
import {
  describeIntegration,
  getIntegrationDatabase,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';
import { rotomInventory, rotomUsers } from '@/_db/schema/SmartRotom';
import { CajaRepository } from './caja.repository';

const U1 = '00000000-0000-4000-8000-0000000c0001';
const UUIDS = [U1];

describeIntegration('CajaRepository delivered_at (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let repository: CajaRepository;

  const seed = async (overrides: Record<string, unknown> = {}) => {
    const [row] = await db
      .insert(rotomInventory)
      .values({
        uuid: U1,
        itemId: 'minecraft:diamond',
        itemType: 'item',
        amount: 1,
        used: 0,
        sourceType: 'arcade',
        ...overrides,
      } as never)
      .$returningId();
    return row.id;
  };

  const rowOf = async (id: number) => {
    const [row] = await db
      .select()
      .from(rotomInventory)
      .where(eq(rotomInventory.id, id));
    return row;
  };

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    repository = new CajaRepository(db as never);
    await db
      .insert(rotomUsers)
      .values(UUIDS.map((uuid, i) => ({ uuid, username: `caja-del-${i}` })))
      .onDuplicateKeyUpdate({ set: { username: 'caja-del' } });
  });

  beforeEach(async () => {
    await db.delete(rotomInventory).where(inArray(rotomInventory.uuid, UUIDS));
  });

  afterAll(async () => {
    await db.delete(rotomInventory).where(inArray(rotomInventory.uuid, UUIDS));
    await db.delete(rotomUsers).where(inArray(rotomUsers.uuid, UUIDS));
    await teardownIntegration();
  });

  it('spend stamps delivered_at together with used', async () => {
    const id = await seed({ amount: 3 });

    const rows = await repository.spend(U1, 'arcade');

    expect(rows).toHaveLength(1);
    const row = await rowOf(id);
    expect(row.used).toBe(3);
    expect(row.deliveredAt).toBeInstanceOf(Date);
  });

  it('keeps mission rows isolated when ids belong to multiple sources', async () => {
    const item = await seed({ sourceType: 'misiones' });
    const other = await seed();
    expect(await repository.spendByIds(U1, [item])).toEqual([]);
    expect(await repository.spend(U1, 'misiones')).toEqual([]);
    const ordinary = await repository.reserveByIds(U1, [item, other], 'arcade');
    expect(ordinary.rows.map((row) => row.id)).toEqual([other]);
    const mission = await repository.reserveByIds(U1, [item], 'misiones');
    expect(mission.rows.map((row) => row.id)).toEqual([item]);
    expect((await rowOf(item)).deliveredAt).toBeNull();
    expect(await repository.confirm(U1, mission.reservationId!)).toBe(1);
    expect(await repository.confirm(U1, mission.reservationId!)).toBe(0);
  });

  it('spendByIds stamps delivered_at', async () => {
    const id = await seed();

    await repository.spendByIds(U1, [id]);

    expect((await rowOf(id)).deliveredAt).toBeInstanceOf(Date);
  });

  it('reserve does not stamp delivered_at; confirm does', async () => {
    const id = await seed();

    const { reservationId } = await repository.reserve(U1, 'arcade');
    expect(reservationId).not.toBeNull();
    expect((await rowOf(id)).deliveredAt).toBeNull();

    const confirmed = await repository.confirm(U1, reservationId as string);

    expect(confirmed).toBe(1);
    const row = await rowOf(id);
    expect(row.used).toBe(1);
    expect(row.deliveredAt).toBeInstanceOf(Date);
  });

  it('leaves an untouched legacy spent row at NULL', async () => {
    const id = await seed({ used: 1 });

    await repository.spend(U1, 'arcade'); // nothing owed: no-op

    const row = await rowOf(id);
    expect(row.used).toBe(1);
    expect(row.deliveredAt).toBeNull();
  });
});
