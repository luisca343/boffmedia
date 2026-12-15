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
  rotomBidkeaEditionUnits,
  rotomBidkeaEditions,
  rotomBidkeaOrders,
  rotomBidkeaPieces,
} from '@/_db/schema/SmartRotomBidkea';
import { BidkeaEditionsRepository } from './editions.repository';
import { BidkeaOrdersRepository } from './orders.repository';
import { EditionRefusedError } from './interfaces/editions.repository.interface';

// Writes and runs against a real MySQL (Docker). Written, NOT run, before migration 0039 is
// approved and applied: the harness replays the migration chain.
const BUYERS = [1, 2, 3, 4].map(
  (n) => `00000000-0000-4000-8000-0000000ed10${n}`,
);
const DAY = 24 * 3600 * 1000;

describeIntegration('Bidkea editions (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let orders: BidkeaOrdersRepository;
  let editions: BidkeaEditionsRepository;
  const pieces: Record<string, number> = {};
  const runs: Record<string, number> = {};

  const piece = async (slug: string) => {
    await db
      .insert(rotomBidkeaPieces)
      .values({
        slug,
        name: slug.toUpperCase(),
        description: 'Pieza de prueba',
        room: 'deco',
        price: 10,
        w: 1,
        h: 1,
        d: 1,
        skinId: `ws:/${slug}`,
        skinType: 'block',
        code: slug.toUpperCase(),
      })
      .onDuplicateKeyUpdate({ set: { active: true } });
    const [row] = await db
      .select()
      .from(rotomBidkeaPieces)
      .where(eq(rotomBidkeaPieces.slug, slug));
    return row.id;
  };

  const run = async (
    slug: string,
    tirada: number,
    startsAt: Date,
    endsAt: Date,
  ) => {
    pieces[slug] = await piece(slug);
    await editions.upsertByPiece({
      pieceId: pieces[slug],
      serie: 'Edición de prueba',
      tirada,
      startsAt,
      endsAt,
    });
    const [row] = await editions.findByPieceIds([pieces[slug]]);
    runs[slug] = row.id;
  };

  /** A pending order with one edition line of `slug` for `buyer`. */
  const order = (buyer: string, slug: string, key: string) =>
    orders.createPending({
      code: `BK-${key.toUpperCase().padEnd(8, 'X').slice(0, 8)}`,
      buyerUuid: buyer,
      idempotencyKey: key,
      total: 10,
      lines: [
        { pieceId: pieces[slug], qty: 1, unitPrice: 10, editionId: runs[slug] },
      ],
    });

  const numbers = async (slug: string) =>
    (
      await db
        .select({ number: rotomBidkeaEditionUnits.number })
        .from(rotomBidkeaEditionUnits)
        .where(eq(rotomBidkeaEditionUnits.editionId, runs[slug]))
    )
      .map((u) => u.number)
      .sort((a, b) => a - b);

  const clean = async () => {
    // Orders cascade to their lines, and lines to their units.
    await db
      .delete(rotomBidkeaOrders)
      .where(inArray(rotomBidkeaOrders.buyerUuid, BUYERS));
    await db.delete(rotomInventory).where(inArray(rotomInventory.uuid, BUYERS));
  };

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    orders = new BidkeaOrdersRepository(db as never);
    editions = new BidkeaEditionsRepository(db as never);
    for (const uuid of BUYERS) {
      await db
        .insert(rotomUsers)
        .values({ uuid, username: `ed-spec-${uuid.slice(-2)}` })
        .onDuplicateKeyUpdate({
          set: { username: `ed-spec-${uuid.slice(-2)}` },
        });
    }
    const now = Date.now();
    await run('ed-spec-last', 1, new Date(now - DAY), new Date(now + DAY));
    await run('ed-spec-three', 3, new Date(now - DAY), new Date(now + DAY));
    await run('ed-spec-ended', 5, new Date(now - 2 * DAY), new Date(now - DAY));
    await run('ed-spec-soon', 5, new Date(now + DAY), new Date(now + 2 * DAY));
  });

  beforeEach(clean);

  afterAll(async () => {
    await clean();
    await db
      .delete(rotomBidkeaEditions)
      .where(inArray(rotomBidkeaEditions.id, Object.values(runs)));
    await db
      .delete(rotomBidkeaPieces)
      .where(inArray(rotomBidkeaPieces.id, Object.values(pieces)));
    await db.delete(rotomUsers).where(inArray(rotomUsers.uuid, BUYERS));
    await teardownIntegration();
  });

  it('gives the last unit to exactly one of two simultaneous buyers', async () => {
    const results = await Promise.allSettled([
      order(BUYERS[0], 'ed-spec-last', 'race-a'),
      order(BUYERS[1], 'ed-spec-last', 'race-b'),
    ]);

    const won = results.filter((r) => r.status === 'fulfilled');
    const lost = results.filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(lost[0].reason).toBeInstanceOf(EditionRefusedError);
    expect(lost[0].reason.reason).toBe('soldOut');
    expect(await numbers('ed-spec-last')).toEqual([1]);
    // The loser's order was rolled back with its claim: no row is left behind.
    const stored = await db
      .select()
      .from(rotomBidkeaOrders)
      .where(inArray(rotomBidkeaOrders.buyerUuid, BUYERS.slice(0, 2)));
    expect(stored).toHaveLength(1);
  });

  it('issues contiguous numbers and refuses the one past the run', async () => {
    await Promise.all(
      BUYERS.slice(0, 3).map((b, i) => order(b, 'ed-spec-three', `three-${i}`)),
    );
    expect(await numbers('ed-spec-three')).toEqual([1, 2, 3]);

    await expect(
      order(BUYERS[3], 'ed-spec-three', 'three-4'),
    ).rejects.toMatchObject({ reason: 'soldOut' });
  });

  it('one per player: a second order under another key is refused, and the table enforces it too', async () => {
    await order(BUYERS[0], 'ed-spec-three', 'own-1');
    await expect(
      order(BUYERS[0], 'ed-spec-three', 'own-2'),
    ).rejects.toMatchObject({ reason: 'owned' });

    // UNIQUE (edition, buyer) holds even for a write that skips the claim (a real, free line).
    const plain = await orders.createPending({
      code: 'BK-PLAINXXX',
      buyerUuid: BUYERS[0],
      idempotencyKey: 'own-plain',
      total: 10,
      lines: [{ pieceId: pieces['ed-spec-last'], qty: 1, unitPrice: 10 }],
    });
    const error = await db
      .insert(rotomBidkeaEditionUnits)
      .values({
        editionId: runs['ed-spec-three'],
        number: 2,
        buyerUuid: BUYERS[0],
        orderLineId: plain.order.lines[0].id,
      })
      .then(
        () => null,
        (e: { code?: string; cause?: { code?: string } }) => e,
      );
    expect(error?.cause?.code ?? error?.code).toBe('ER_DUP_ENTRY');
  });

  it('a refused order gives its number back and the next buyer gets it', async () => {
    const a = await order(BUYERS[0], 'ed-spec-three', 'free-a');
    await order(BUYERS[1], 'ed-spec-three', 'free-b');
    expect(await numbers('ed-spec-three')).toEqual([1, 2]);

    await orders.cancel(a.order.id);
    expect(await numbers('ed-spec-three')).toEqual([2]);

    await order(BUYERS[2], 'ed-spec-three', 'free-c');
    expect(await numbers('ed-spec-three')).toEqual([1, 2]);
  });

  it('judges the window on the server clock: ended and not yet open are closed', async () => {
    await expect(
      order(BUYERS[0], 'ed-spec-ended', 'win-1'),
    ).rejects.toMatchObject({ reason: 'closed' });
    await expect(
      order(BUYERS[0], 'ed-spec-soon', 'win-2'),
    ).rejects.toMatchObject({ reason: 'closed' });
  });

  it('names the delivered unit and shows its number in Recogida and Ediciones', async () => {
    const { order: pending } = await order(
      BUYERS[0],
      'ed-spec-three',
      'paid-1',
    );
    const paid = await orders.markPaidWithRows(pending.id, 501, [
      {
        lineId: pending.lines[0].id,
        itemId: 'armourers_workshop:skin',
        itemType: 'skin:block',
        itemData: 'ws:/ed-spec-three',
        amount: 1,
      },
    ]);
    const inventoryId = paid.lines[0].inventoryId!;

    const names = await orders.editionNames([
      inventoryId,
      inventoryId + 100000,
    ]);
    expect([...names.entries()]).toEqual([
      [inventoryId, 'ED-SPEC-THREE · Edición de prueba n.º 01 de 3'],
    ]);

    const [pickup] = await orders.listPendingByBuyer(BUYERS[0]);
    expect(pickup).toMatchObject({ editionNumber: 1, tirada: 3 });

    const list = await editions.listForCatalogue(BUYERS[0]);
    const three = list.find((e) => e.slug === 'ed-spec-three')!;
    expect(three).toMatchObject({ taken: 1, soldOutAt: null });
    expect(three.mine?.number).toBe(1);
    expect(three.mine?.boughtAt).toBeInstanceOf(Date);
    const anonymous = await editions.listForCatalogue();
    expect(anonymous.find((e) => e.slug === 'ed-spec-three')?.mine).toBeNull();
  });
});
