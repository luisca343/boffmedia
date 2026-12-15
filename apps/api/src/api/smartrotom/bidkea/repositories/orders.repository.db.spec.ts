import { eq, inArray } from 'drizzle-orm';
import {
  describeIntegration,
  getIntegrationDatabase,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';
import { rotomInventory, rotomUsers } from '@/_db/schema/SmartRotom';
import {
  rotomBidkeaOrderLines,
  rotomBidkeaOrders,
  rotomBidkeaPieces,
} from '@/_db/schema/SmartRotomBidkea';
import { BidkeaOrdersRepository } from './orders.repository';

// Writes and runs against a real MySQL (Docker). Written, NOT run, before migration 0035 is
// approved and applied: the harness replays the migration chain.
const BUYER = '00000000-0000-4000-8000-0000000b1d01';
// SL4 (migration 0040): the recipient of a gift.
const FRIEND = '00000000-0000-4000-8000-0000000b1d02';

describeIntegration('BidkeaOrdersRepository (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let repository: BidkeaOrdersRepository;
  let pieceId: number;

  const clean = async () => {
    await db
      .delete(rotomBidkeaOrders)
      .where(eq(rotomBidkeaOrders.buyerUuid, BUYER));
    await db
      .delete(rotomInventory)
      .where(inArray(rotomInventory.uuid, [BUYER, FRIEND]));
  };

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    repository = new BidkeaOrdersRepository(db as never);
    await db
      .insert(rotomUsers)
      .values({ uuid: BUYER, username: 'bidkea-db-spec' })
      .onDuplicateKeyUpdate({ set: { username: 'bidkea-db-spec' } });
    await db
      .insert(rotomUsers)
      .values({ uuid: FRIEND, username: 'bidkea-db-friend' })
      .onDuplicateKeyUpdate({ set: { username: 'bidkea-db-friend' } });
    await db
      .insert(rotomBidkeaPieces)
      .values({
        slug: 'db-spec-piece',
        name: 'Pieza',
        description: 'Pieza de prueba',
        room: 'salon',
        price: 10,
        w: 1,
        h: 1,
        d: 1,
        skinId: 'ws:/db-spec',
        skinType: 'block',
        code: 'DBSPEC-1',
      })
      .onDuplicateKeyUpdate({ set: { name: 'Pieza' } });
    const [piece] = await db
      .select()
      .from(rotomBidkeaPieces)
      .where(eq(rotomBidkeaPieces.slug, 'db-spec-piece'));
    pieceId = piece.id;
  });

  beforeEach(clean);

  afterAll(async () => {
    await clean();
    await db.delete(rotomBidkeaPieces).where(eq(rotomBidkeaPieces.id, pieceId));
    await db
      .delete(rotomUsers)
      .where(inArray(rotomUsers.uuid, [BUYER, FRIEND]));
    await teardownIntegration();
  });

  const input = (code: string, key = 'key-1') => ({
    code,
    buyerUuid: BUYER,
    idempotencyKey: key,
    total: 20,
    lines: [{ pieceId, qty: 2, unitPrice: 10 }],
  });

  it('holds UNIQUE (buyer, key): the same key returns the stored order and inserts nothing', async () => {
    const first = await repository.createPending(input('BK-AAAAAAAA'));
    const second = await repository.createPending(input('BK-BBBBBBBB'));

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.order.code).toBe('BK-AAAAAAAA');
    const rows = await db
      .select()
      .from(rotomBidkeaOrders)
      .where(eq(rotomBidkeaOrders.buyerUuid, BUYER));
    expect(rows).toHaveLength(1);
  });

  it('rethrows a collision on code alone so the caller can redraw', async () => {
    await repository.createPending(input('BK-CCCCCCCC', 'key-a'));
    await expect(
      repository.createPending(input('BK-CCCCCCCC', 'key-b')),
    ).rejects.toBeDefined();
  });

  it('pays in one transaction: order, inventory row and line pointer', async () => {
    const { order } = await repository.createPending(input('BK-DDDDDDDD'));

    const paid = await repository.markPaidWithRows(order.id, 77, [
      {
        lineId: order.lines[0].id,
        itemId: 'armourers_workshop:skin',
        itemType: 'skin:block',
        itemData: 'ws:/db-spec',
        amount: 2,
      },
    ]);

    expect(paid.status).toBe('paid');
    expect(paid.txId).toBe(77);
    expect(paid.lines[0].inventoryId).not.toBeNull();
    const [inv] = await db
      .select()
      .from(rotomInventory)
      .where(eq(rotomInventory.id, paid.lines[0].inventoryId as number));
    expect(inv).toMatchObject({
      uuid: BUYER,
      sourceType: 'bidkea',
      itemType: 'skin:block',
      amount: 2,
      used: 0,
    });
    // A second call writes nothing.
    await repository.markPaidWithRows(order.id, 77, []);
    const count = await db
      .select()
      .from(rotomInventory)
      .where(eq(rotomInventory.uuid, BUYER));
    expect(count).toHaveLength(1);
  });

  it('rolls back every row when a line update fails', async () => {
    const { order } = await repository.createPending(input('BK-EEEEEEEE'));

    await expect(
      repository.markPaidWithRows(order.id, 78, [
        {
          lineId: order.lines[0].id,
          itemId: 'armourers_workshop:skin',
          itemType: 'skin:block',
          itemData: 'ws:/db-spec',
          amount: 1,
        },
        {
          // itemType is varchar(32): this row cannot be inserted.
          lineId: order.lines[0].id,
          itemId: 'armourers_workshop:skin',
          itemType: 'x'.repeat(40),
          itemData: 'ws:/db-spec',
          amount: 1,
        },
      ]),
    ).rejects.toBeDefined();

    const stored = await repository.findByKey(BUYER, 'key-1');
    expect(stored?.status).toBe('pending');
    expect(stored?.lines[0].inventoryId).toBeNull();
    const inventory = await db
      .select()
      .from(rotomInventory)
      .where(eq(rotomInventory.uuid, BUYER));
    expect(inventory).toHaveLength(0);
    const lines = await db
      .select()
      .from(rotomBidkeaOrderLines)
      .where(eq(rotomBidkeaOrderLines.orderId, order.id));
    expect(lines[0].inventoryId).toBeNull();
  });

  it('writes a gift for its recipient: their Recogida lists it with sender and note, the sender sees it sent', async () => {
    const { order } = await repository.createPending({
      ...input('BK-GGGGGGGG', 'gift-1'),
      total: 10,
      lines: [{ pieceId, qty: 1, unitPrice: 10 }],
      recipientUuid: FRIEND,
      note: '¡Para tu casa nueva!',
    });
    expect(order).toMatchObject({
      recipientUuid: FRIEND,
      note: '¡Para tu casa nueva!',
    });

    const paid = await repository.markPaidWithRows(order.id, 79, [
      {
        lineId: order.lines[0].id,
        itemId: 'armourers_workshop:skin',
        itemType: 'skin:block',
        itemData: 'ws:/db-spec',
        amount: 1,
      },
    ]);
    expect(paid.paidNow).toBe(true);
    const [inv] = await db
      .select()
      .from(rotomInventory)
      .where(eq(rotomInventory.id, paid.lines[0].inventoryId as number));
    expect(inv.uuid).toBe(FRIEND);
    expect((await repository.markPaidWithRows(order.id, 79, [])).paidNow).toBe(
      false,
    );

    const theirs = await repository.listPendingByBuyer(FRIEND);
    expect(theirs).toEqual([
      expect.objectContaining({
        orderCode: 'BK-GGGGGGGG',
        fromName: 'bidkea-db-spec',
        note: '¡Para tu casa nueva!',
      }),
    ]);
    expect(await repository.listPendingByBuyer(BUYER)).toEqual([]);
    expect(await repository.listSentGifts(BUYER)).toEqual([
      expect.objectContaining({
        orderCode: 'BK-GGGGGGGG',
        toName: 'bidkea-db-friend',
        deliveredAt: null,
      }),
    ]);

    await db
      .update(rotomInventory)
      .set({ used: 1, deliveredAt: new Date() })
      .where(eq(rotomInventory.id, inv.id));
    const [sent] = await repository.listSentGifts(BUYER);
    expect(sent.deliveredAt).not.toBeNull();
  });

  it('finds a player by exact name only', async () => {
    expect(await repository.findPlayerByName('bidkea-db-friend')).toEqual({
      uuid: FRIEND,
      name: 'bidkea-db-friend',
    });
    expect(await repository.findPlayerByName('bidkea-db-fr')).toBeNull();
  });
});
