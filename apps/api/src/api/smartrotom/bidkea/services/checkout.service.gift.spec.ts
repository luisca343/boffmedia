import { ConflictError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { BIDKEA_GIFT_LINK, BidkeaCheckoutService } from './checkout.service';
import type {
  CancelOutcome,
  DeliveryRowInput,
  DirectoryPlayer,
  IBidkeaOrdersRepository,
  OrderRow,
  PendingOrderInput,
} from '../repositories/interfaces/orders.repository.interface';
import type {
  IBidkeaPiecesRepository,
  PieceRow,
} from '../repositories/interfaces/pieces.repository.interface';
import type {
  EditionRow,
  IBidkeaEditionsRepository,
} from '../repositories/interfaces/editions.repository.interface';

const BUYER = '00000000-0000-4000-8000-000000000001';
const NEREA = '00000000-0000-4000-8000-000000000002';
const NO_BANK = '00000000-0000-4000-8000-000000000003';

const piece = (id: number, slug: string, price: number): PieceRow => ({
  id,
  slug,
  name: slug.toUpperCase(),
  description: 'd',
  room: 'salon',
  price,
  w: 1,
  h: 1,
  d: 1,
  skinId: `ws:/${slug}`,
  skinType: 'block',
  code: `ART-${id}`,
  sortOrder: id,
  active: true,
});

class FakePieces implements IBidkeaPiecesRepository {
  constructor(public rows: PieceRow[]) {}
  findActive = async () => this.rows;
  findBySlugs = async (slugs: string[]) =>
    this.rows.filter((r) => slugs.includes(r.slug));
  findByIds = async (ids: number[]) =>
    this.rows.filter((r) => ids.includes(r.id));
  findAll = async () => this.rows;
  upsertBySlug = async () => undefined;
  deactivateMissing = async () => [];
}

class FakeEditions implements IBidkeaEditionsRepository {
  constructor(public rows: EditionRow[] = []) {}
  listForCatalogue = async () => [];
  findByPieceIds = async (ids: number[]) =>
    this.rows.filter((r) => ids.includes(r.pieceId));
  findAll = async () => this.rows;
  upsertByPiece = async () => undefined;
}

/**
 * Orders as the real repository keeps them, down to the one rule this slice adds: the delivery
 * rows of a gift are written for the recipient (`uuid`), never the buyer.
 */
class FakeOrders implements IBidkeaOrdersRepository {
  orders: OrderRow[] = [];
  inventory: (DeliveryRowInput & { orderId: number; uuid: string })[] = [];
  failRowsOnce = false;
  players: DirectoryPlayer[] = [
    { uuid: BUYER, name: 'Luisca' },
    { uuid: NEREA, name: 'Nerea_22' },
    { uuid: NO_BANK, name: 'Sin_Banco' },
  ];
  private nextId = 1;

  async createPending(input: PendingOrderInput) {
    const dup = this.orders.find(
      (o) =>
        o.buyerUuid === input.buyerUuid &&
        o.idempotencyKey === input.idempotencyKey,
    );
    if (dup) return { order: dup, created: false };
    const order: OrderRow = {
      id: this.nextId++,
      code: input.code,
      buyerUuid: input.buyerUuid,
      idempotencyKey: input.idempotencyKey,
      status: 'pending',
      total: input.total,
      txId: null,
      createdAt: new Date(),
      paidAt: null,
      recipientUuid: input.recipientUuid ?? null,
      note: input.note ?? null,
      lines: input.lines.map((l, i) => ({
        id: i + 1,
        pieceId: l.pieceId,
        qty: l.qty,
        unitPrice: l.unitPrice,
        inventoryId: null,
      })),
    };
    this.orders.push(order);
    return { order, created: true };
  }
  findByKey = async (buyer: string, key: string) =>
    this.orders.find(
      (o) => o.buyerUuid === buyer && o.idempotencyKey === key,
    ) ?? null;
  async markPaidWithRows(
    orderId: number,
    txId: number,
    rows: DeliveryRowInput[],
  ) {
    if (this.failRowsOnce) {
      this.failRowsOnce = false;
      throw new Error('db down');
    }
    const order = this.orders.find((o) => o.id === orderId)!;
    if (order.status === 'paid') return { ...order, paidNow: false };
    rows.forEach((r) =>
      this.inventory.push({
        ...r,
        orderId,
        uuid: order.recipientUuid ?? order.buyerUuid,
      }),
    );
    order.status = 'paid';
    order.txId = txId;
    this.charging.delete(orderId);
    return { ...order, paidNow: true };
  }
  /** Orders whose debit is in flight (a charge mark that never goes stale here). */
  charging = new Set<number>();
  claimCharge = async (orderId: number) => {
    const order = this.orders.find((o) => o.id === orderId)!;
    if (order.status !== 'pending' || this.charging.has(orderId)) return null;
    this.charging.add(orderId);
    return -1;
  };
  releaseCharge = async (orderId: number) => {
    this.charging.delete(orderId);
  };
  /** As the real one: never cancels an order whose charge is in the ledger (W-M3) or in flight. */
  async cancel(orderId: number): Promise<CancelOutcome> {
    const order = this.orders.find((o) => o.id === orderId)!;
    if (order.status === 'paid') return { outcome: 'paid' };
    if (order.status === 'cancelled') return { outcome: 'cancelled' };
    const txId = this.ledger(`bidkea:${order.code}`);
    if (txId !== undefined) return { outcome: 'charged', txId };
    if (this.charging.has(orderId)) return { outcome: 'charging' };
    order.status = 'cancelled';
    return { outcome: 'cancelled' };
  }
  chargeOf = async (orderId: number) => {
    const order = this.orders.find((o) => o.id === orderId)!;
    return this.ledger(`bidkea:${order.code}`) ?? null;
  };
  /** The ledger as the real repository reads it: the tx id keyed `bidkea:<code>`, if any. */
  ledger: (key: string) => number | undefined = () => undefined;
  findChargedPending = async (buyer: string) =>
    this.orders
      .filter((o) => o.buyerUuid === buyer && o.status !== 'paid')
      .flatMap((order) => {
        const txId = this.ledger(`bidkea:${order.code}`);
        return txId === undefined ? [] : [{ order, txId }];
      });
  editionNames = async () => new Map<number, string>();
  listPendingByBuyer = async () => [];
  listDeliveredLast20 = async () => [];
  listSentGifts = async () => [];
  findPlayerByName = async (name: string) =>
    this.players.find((p) => p.name === name) ?? null;
  usernamesOf = async (uuids: string[]) =>
    new Map(
      this.players
        .filter((p) => uuids.includes(p.uuid))
        .map((p) => [p.uuid, p.name]),
    );
}

/** A StarBank that dedupes on the idempotency key, like the real ledger. */
class FakeBank {
  balance = 1000;
  charges: { uuid: string; amount: number; key: string }[] = [];
  readonly byKey = new Map<string, number>();

  credit = jest.fn(
    async (
      _acc: unknown,
      uuid: string,
      amount: number,
      _t: unknown,
      _r: string,
      key: string,
    ) => {
      if (this.byKey.has(key)) return this.byKey.get(key)!;
      if (amount > this.balance) {
        throw Object.assign(new Error('Insufficient balance'), { status: 400 });
      }
      this.balance -= amount;
      const tx = this.charges.length + 100;
      this.charges.push({ uuid, amount, key });
      this.byKey.set(key, tx);
      return tx;
    },
  );
  playerMainBalance = jest.fn(async () => this.balance);
}

describe('BidkeaCheckoutService gifts', () => {
  let orders: FakeOrders;
  let bank: FakeBank;
  let notices: { createNotification: jest.Mock };
  let service: BidkeaCheckoutService;
  const logger = { error: jest.fn(), warn: jest.fn() } as any;
  const KEY = '11111111-1111-4111-8111-111111111111';
  const gift = (to: string, note?: string) => ({
    key: KEY,
    lines: [{ slug: 'wooloo', qty: 1 }],
    expectedTotal: 150,
    gift: { to, ...(note !== undefined ? { note } : {}) },
  });

  async function refusal(p: Promise<unknown>): Promise<string | undefined> {
    try {
      await p;
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictError);
      return (error as ConflictError).code;
    }
    throw new Error('expected a refusal');
  }

  beforeEach(() => {
    orders = new FakeOrders();
    bank = new FakeBank();
    orders.ledger = (key) => bank.byKey.get(key);
    notices = { createNotification: jest.fn(async () => ({})) };
    service = new BidkeaCheckoutService(
      logger,
      new FakePieces([
        piece(1, 'wooloo', 150),
        piece(2, 'lamp', 40),
        piece(4, 'lapras', 200),
      ]),
      orders,
      new FakeEditions([
        {
          id: 9,
          pieceId: 4,
          serie: 'Edición de invierno',
          tirada: 50,
          startsAt: new Date('2026-12-01T00:00:00Z'),
          endsAt: new Date('2027-01-01T00:00:00Z'),
        },
      ]),
      bank as any,
      {
        findUserMainAccount: async (uuid: string) =>
          uuid === NO_BANK ? null : { id: 1, balance: 0 },
      },
      notices as any,
    );
  });

  it('charges the buyer once and writes the delivery row for the recipient, with the note', async () => {
    const res = await service.checkout(
      BUYER,
      gift('Nerea_22', '  ¡Para tu casa nueva!  '),
    );

    expect(res.total).toBe(150);
    expect(bank.charges).toEqual([
      { uuid: BUYER, amount: 150, key: `bidkea:${res.orderCode}` },
    ]);
    expect(orders.inventory).toHaveLength(1);
    expect(orders.inventory[0].uuid).toBe(NEREA);
    expect(orders.orders[0]).toMatchObject({
      recipientUuid: NEREA,
      note: '¡Para tu casa nueva!',
    });
    expect(notices.createNotification).toHaveBeenCalledTimes(1);
    expect(notices.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        userUuid: NEREA,
        type: 'bidkea.gift',
        title: 'Luisca te ha regalado WOOLOO',
        link: BIDKEA_GIFT_LINK,
      }),
    );
  });

  it('a retry with the same key charges once and notifies once', async () => {
    await service.checkout(BUYER, gift('Nerea_22'));
    const again = await service.checkout(BUYER, gift('Nerea_22'));

    expect(again.replayed).toBe(true);
    expect(bank.charges).toHaveLength(1);
    expect(orders.inventory).toHaveLength(1);
    expect(notices.createNotification).toHaveBeenCalledTimes(1);
  });

  it('a retry after the rows failed finishes the gift without a second charge, and notifies then', async () => {
    orders.failRowsOnce = true;
    expect(await refusal(service.checkout(BUYER, gift('Nerea_22')))).toBe(
      ApiErrorCode.BIDKEA_PENDING,
    );
    expect(notices.createNotification).not.toHaveBeenCalled();

    await service.checkout(BUYER, gift('Nerea_22'));
    expect(bank.charges).toHaveLength(1);
    expect(orders.inventory.map((r) => r.uuid)).toEqual([NEREA]);
    expect(notices.createNotification).toHaveBeenCalledTimes(1);
  });

  it("a charged gift completed by the buyer's Recogida load notifies once, and the late retry does not again", async () => {
    orders.failRowsOnce = true;
    expect(await refusal(service.checkout(BUYER, gift('Nerea_22')))).toBe(
      ApiErrorCode.BIDKEA_PENDING,
    );

    await service.listOrders(BUYER);
    expect(orders.inventory.map((r) => r.uuid)).toEqual([NEREA]);
    expect(notices.createNotification).toHaveBeenCalledTimes(1);

    const again = await service.checkout(BUYER, gift('Nerea_22'));
    expect(again.replayed).toBe(true);
    expect(bank.charges).toHaveLength(1);
    expect(notices.createNotification).toHaveBeenCalledTimes(1);
  });

  it('the same key for a different recipient is a conflict, not a second gift', async () => {
    await service.checkout(BUYER, gift('Nerea_22'));
    expect(await refusal(service.checkout(BUYER, gift('Sin_Banco')))).toBe(
      ApiErrorCode.BANK_IDEMPOTENCY_CONFLICT,
    );
    expect(bank.charges).toHaveLength(1);
  });

  it.each([
    ['yourself', gift('Luisca'), ApiErrorCode.BIDKEA_GIFT_INVALID],
    [
      'an unknown player',
      gift('Nadie'),
      ApiErrorCode.BIDKEA_GIFT_UNKNOWN_PLAYER,
    ],
    [
      'a player without StarBank',
      gift('Sin_Banco'),
      ApiErrorCode.BIDKEA_GIFT_NO_ACCOUNT,
    ],
    [
      'a numbered edition',
      { ...gift('Nerea_22'), lines: [{ slug: 'lapras', qty: 1 }] },
      ApiErrorCode.BIDKEA_GIFT_INVALID,
    ],
    [
      'more than one unit',
      { ...gift('Nerea_22'), lines: [{ slug: 'wooloo', qty: 2 }] },
      ApiErrorCode.BIDKEA_GIFT_INVALID,
    ],
    [
      'more than one piece',
      {
        ...gift('Nerea_22'),
        lines: [
          { slug: 'wooloo', qty: 1 },
          { slug: 'lamp', qty: 1 },
        ],
      },
      ApiErrorCode.BIDKEA_GIFT_INVALID,
    ],
  ])(
    'refuses a gift to %s with nothing written or charged',
    async (_case, body, code) => {
      expect(await refusal(service.checkout(BUYER, body))).toBe(code);
      expect(orders.orders).toHaveLength(0);
      expect(bank.charges).toHaveLength(0);
      expect(notices.createNotification).not.toHaveBeenCalled();
    },
  );

  describe('by uuid (W-M4)', () => {
    const byUuid = (toUuid: string, to = 'Nerea_22') => ({
      ...gift(to),
      gift: { to, toUuid },
    });

    it('delivers to the picked uuid even when the name now belongs to someone else', async () => {
      orders.players = [
        { uuid: BUYER, name: 'Luisca' },
        { uuid: NEREA, name: 'Nerea_nueva' },
        { uuid: NO_BANK, name: 'Nerea_22' },
      ];
      await service.checkout(BUYER, byUuid(NEREA));
      expect(orders.orders[0].recipientUuid).toBe(NEREA);
      expect(orders.inventory.map((r) => r.uuid)).toEqual([NEREA]);
    });

    it('a rename between a lost reply and the retry is the same gift: no conflict, one charge', async () => {
      orders.failRowsOnce = true;
      expect(await refusal(service.checkout(BUYER, byUuid(NEREA)))).toBe(
        ApiErrorCode.BIDKEA_PENDING,
      );
      orders.players = orders.players.map((p) =>
        p.uuid === NEREA ? { ...p, name: 'Nerea_nueva' } : p,
      );

      const again = await service.checkout(BUYER, byUuid(NEREA));
      expect(again.replayed).toBe(true);
      expect(bank.charges).toHaveLength(1);
      expect(orders.inventory.map((r) => r.uuid)).toEqual([NEREA]);
    });

    it('the same key for another uuid is still a conflict', async () => {
      await service.checkout(BUYER, byUuid(NEREA));
      expect(
        await refusal(service.checkout(BUYER, byUuid(NO_BANK, 'Sin_Banco'))),
      ).toBe(ApiErrorCode.BANK_IDEMPOTENCY_CONFLICT);
      expect(bank.charges).toHaveLength(1);
    });

    it.each([
      [
        'an unknown uuid',
        '00000000-0000-4000-8000-0000000000ff',
        ApiErrorCode.BIDKEA_GIFT_UNKNOWN_PLAYER,
      ],
      ['yourself', BUYER, ApiErrorCode.BIDKEA_GIFT_INVALID],
      [
        'a player without StarBank',
        NO_BANK,
        ApiErrorCode.BIDKEA_GIFT_NO_ACCOUNT,
      ],
    ])(
      'refuses %s with nothing written or charged',
      async (_case, uuid, code) => {
        expect(await refusal(service.checkout(BUYER, byUuid(uuid)))).toBe(code);
        expect(orders.orders).toHaveLength(0);
        expect(bank.charges).toHaveLength(0);
      },
    );
  });

  it('a short balance cancels the gift with the typed code and charges nothing', async () => {
    bank.balance = 100;
    expect(await refusal(service.checkout(BUYER, gift('Nerea_22')))).toBe(
      ApiErrorCode.BIDKEA_SHORT_BALANCE,
    );
    expect(orders.orders[0].status).toBe('cancelled');
    expect(orders.inventory).toHaveLength(0);
    expect(notices.createNotification).not.toHaveBeenCalled();
  });

  it('a failed notice never fails a paid gift', async () => {
    notices.createNotification.mockRejectedValueOnce(new Error('socket down'));
    const res = await service.checkout(BUYER, gift('Nerea_22'));
    expect(res.orderCode).toMatch(/^BK-/);
    expect(orders.inventory).toHaveLength(1);
  });
});
