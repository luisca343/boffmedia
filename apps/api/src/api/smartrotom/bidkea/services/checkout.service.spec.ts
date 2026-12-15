import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ConflictError } from '@/common/errors/domain-error';
import {
  BidkeaCheckoutService,
  newOrderCode,
  permanentRefusal,
} from './checkout.service';
import {
  CHARGE_MARK_STALE_SECONDS,
  type CancelOutcome,
  type DeliveryRowInput,
  type IBidkeaOrdersRepository,
  type OrderRow,
  type PendingOrderInput,
} from '../repositories/interfaces/orders.repository.interface';
import type {
  IBidkeaPiecesRepository,
  PieceRow,
} from '../repositories/interfaces/pieces.repository.interface';
import {
  EditionRefusal,
  EditionRefusedError,
  EditionRow,
  IBidkeaEditionsRepository,
} from '../repositories/interfaces/editions.repository.interface';

const BUYER = '00000000-0000-4000-8000-000000000001';

const piece = (
  id: number,
  slug: string,
  price: number,
  active = true,
): PieceRow => ({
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
  skinType: id === 1 ? 'block_multi' : 'block',
  code: `ART-${id}`,
  sortOrder: id,
  active,
});

class FakePieces implements IBidkeaPiecesRepository {
  constructor(public rows: PieceRow[]) {}
  findActive = async () => this.rows.filter((r) => r.active);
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

class FakeOrders implements IBidkeaOrdersRepository {
  orders: OrderRow[] = [];
  inventory: (DeliveryRowInput & { orderId: number })[] = [];
  failRowsOnce = false;
  /** What the real transaction's edition claim would refuse, by piece id. */
  refuse = new Map<number, EditionRefusal>();
  pendingInputs: PendingOrderInput[] = [];
  private nextId = 1;

  async createPending(input: PendingOrderInput) {
    const dup = this.orders.find(
      (o) =>
        o.buyerUuid === input.buyerUuid &&
        o.idempotencyKey === input.idempotencyKey,
    );
    if (dup) return { order: dup, created: false };
    for (const l of input.lines) {
      const reason = this.refuse.get(l.pieceId);
      if (l.editionId && reason)
        throw new EditionRefusedError(l.pieceId, reason);
    }
    this.pendingInputs.push(input);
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
    if (order.status === 'paid') return order;
    rows.forEach((r) => this.inventory.push({ ...r, orderId }));
    order.status = 'paid';
    order.txId = txId;
    this.marks.delete(orderId);
    return order;
  }
  /** The database clock, in seconds: what a charge mark's age is read against. */
  clock = 1_000_000;
  /** Charge marks by order id: the second each was set, as the real tx_id mark holds it. */
  marks = new Map<number, number>();
  private freshMark(orderId: number): boolean {
    const at = this.marks.get(orderId);
    return at !== undefined && this.clock - at < CHARGE_MARK_STALE_SECONDS;
  }
  /** As the real one: a pending order without a fresh mark is marked; a stale mark is taken over. */
  claimCharge = jest.fn(async (orderId: number) => {
    const order = this.orders.find((o) => o.id === orderId)!;
    if (order.status !== 'pending' || this.freshMark(orderId)) return null;
    this.marks.set(orderId, this.clock);
    return -this.clock;
  });
  releaseCharge = jest.fn(async (orderId: number, mark: number) => {
    const order = this.orders.find((o) => o.id === orderId)!;
    if (order.status === 'pending' && this.marks.get(orderId) === -mark) {
      this.marks.delete(orderId);
    }
  });
  /**
   * As the real one: never cancels an order whose own charge is in the ledger (W-M3), nor one whose
   * debit is in flight under a fresh mark (N-RACE). The ledger is read first.
   */
  async cancel(orderId: number): Promise<CancelOutcome> {
    const order = this.orders.find((o) => o.id === orderId)!;
    if (order.status === 'paid') return { outcome: 'paid' };
    if (order.status === 'cancelled') return { outcome: 'cancelled' };
    const txId = this.ledger(`bidkea:${order.code}`);
    if (txId !== undefined) return { outcome: 'charged', txId };
    if (this.freshMark(orderId)) return { outcome: 'charging' };
    order.status = 'cancelled';
    this.marks.delete(orderId);
    return { outcome: 'cancelled' };
  }
  chargeOf = jest.fn(async (orderId: number) => {
    const order = this.orders.find((o) => o.id === orderId)!;
    return this.ledger(`bidkea:${order.code}`) ?? null;
  });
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
  findPlayerByName = async () => null;
  usernamesOf = async () => new Map<string, string>();
}

/** A StarBank that dedupes on the idempotency key, like the real ledger. */
class FakeBank {
  balance = 1000;
  charges: { amount: number; key: string }[] = [];
  readonly byKey = new Map<string, number>();
  failWith: any = null;
  /** Set by holdDebit: the debit waits on it, as a ledger transaction still in flight. */
  private hold: { gate: Promise<void>; entered: () => void } | null = null;

  /** The next debit stops inside StarBank until `release()`; `inDebit` resolves once it is there. */
  holdDebit(): { inDebit: Promise<void>; release: () => void } {
    let release!: () => void;
    let entered!: () => void;
    const inDebit = new Promise<void>((r) => (entered = r));
    this.hold = { gate: new Promise<void>((r) => (release = r)), entered };
    return { inDebit, release };
  }

  credit = jest.fn(
    async (
      _acc: unknown,
      _uuid: string,
      amount: number,
      _t: unknown,
      _r: string,
      key: string,
    ) => {
      if (this.hold) {
        const { gate, entered } = this.hold;
        this.hold = null;
        entered();
        await gate;
      }
      if (this.failWith) throw this.failWith;
      if (this.byKey.has(key)) return this.byKey.get(key)!;
      if (amount > this.balance) {
        throw Object.assign(new Error('Insufficient balance'), { status: 400 });
      }
      this.balance -= amount;
      const tx = this.charges.length + 100;
      this.charges.push({ amount, key });
      this.byKey.set(key, tx);
      return tx;
    },
  );
  playerMainBalance = jest.fn(async () => this.balance);
}

describe('BidkeaCheckoutService', () => {
  let pieces: FakePieces;
  let orders: FakeOrders;
  let editions: FakeEditions;
  let bank: FakeBank;
  let service: BidkeaCheckoutService;
  const logger = { error: jest.fn(), warn: jest.fn() } as any;

  beforeEach(() => {
    pieces = new FakePieces([
      piece(1, 'piano', 300),
      piece(2, 'lamp', 40),
      piece(3, 'old', 10, false),
      piece(4, 'lapras', 200),
    ]);
    orders = new FakeOrders();
    editions = new FakeEditions([
      {
        id: 9,
        pieceId: 4,
        serie: 'Edición de invierno',
        tirada: 50,
        startsAt: new Date('2026-12-01T00:00:00Z'),
        endsAt: new Date('2027-01-01T00:00:00Z'),
      },
    ]);
    bank = new FakeBank();
    orders.ledger = (key) => bank.byKey.get(key);
    service = new BidkeaCheckoutService(
      logger,
      pieces,
      orders,
      editions,
      bank as any,
      { findUserMainAccount: async () => ({ id: 1, balance: 0 }) },
      { createNotification: jest.fn() } as any,
    );
  });

  const lines = [
    { slug: 'piano', qty: 1 },
    { slug: 'lamp', qty: 2 },
  ];

  it('prices from the catalogue and writes one delivery row per line', async () => {
    const result = await service.checkout(BUYER, {
      key: 'k1',
      lines,
      expectedTotal: 380,
    });

    expect(result.total).toBe(380);
    expect(result.replayed).toBe(false);
    expect(result.orderCode).toMatch(/^BK-[A-HJ-NP-Z2-9]{8}$/);
    expect(bank.charges).toEqual([
      { amount: 380, key: `bidkea:${result.orderCode}` },
    ]);
    expect(orders.inventory).toMatchObject([
      {
        itemId: 'armourers_workshop:skin',
        itemType: 'skin:block_multi',
        itemData: 'ws:/piano',
        amount: 1,
      },
      { itemType: 'skin:block', itemData: 'ws:/lamp', amount: 2 },
    ]);
    expect(result.balanceAfter).toBe(620);
  });

  it('the same key twice gives one debit and one order', async () => {
    const first = await service.checkout(BUYER, {
      key: 'k1',
      lines,
      expectedTotal: 380,
    });
    const second = await service.checkout(BUYER, {
      key: 'k1',
      lines,
      expectedTotal: 380,
    });

    expect(second.orderCode).toBe(first.orderCode);
    expect(second.replayed).toBe(true);
    expect(bank.charges).toHaveLength(1);
    expect(orders.orders).toHaveLength(1);
    expect(orders.inventory).toHaveLength(2);
  });

  it('the same key with another basket is a conflict and charges nothing more', async () => {
    await service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 });
    await expect(
      service.checkout(BUYER, {
        key: 'k1',
        lines: [{ slug: 'lamp', qty: 1 }],
        expectedTotal: 40,
      }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BANK_IDEMPOTENCY_CONFLICT });
    expect(bank.charges).toHaveLength(1);
  });

  it('a short balance never charges, cancels the order and writes no rows', async () => {
    bank.balance = 10;

    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({
      code: ApiErrorCode.BIDKEA_SHORT_BALANCE,
    });

    expect(bank.charges).toHaveLength(0);
    expect(orders.orders[0].status).toBe('cancelled');
    expect(orders.inventory).toHaveLength(0);
    // A cancelled key stays refused: a new attempt needs a new key.
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({
      code: ApiErrorCode.BIDKEA_FAILED,
    });
  });

  it('an unknown or inactive slug is refused before any order or money', async () => {
    for (const slug of ['ghost', 'old']) {
      await expect(
        service.checkout(BUYER, {
          key: `k-${slug}`,
          lines: [{ slug, qty: 1 }],
          expectedTotal: 10,
        }),
      ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PIECE_UNAVAILABLE });
    }
    expect(orders.orders).toHaveLength(0);
    expect(bank.credit).not.toHaveBeenCalled();
  });

  it('a buyer with no StarBank account is refused and the order cancelled', async () => {
    bank.failWith = Object.assign(
      new Error('Player x has no main StarBank account'),
      {
        status: 404,
      },
    );
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({
      code: ApiErrorCode.BIDKEA_NO_ACCOUNT,
    });
    expect(orders.orders[0].status).toBe('cancelled');
  });

  it('an unknown charge failure leaves the order pending for a same-key retry', async () => {
    bank.failWith = new Error('connection reset');
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PENDING });
    expect(orders.orders[0].status).toBe('pending');

    bank.failWith = null;
    const retry = await service.checkout(BUYER, {
      key: 'k1',
      lines,
      expectedTotal: 380,
    });
    expect(retry.replayed).toBe(true);
    expect(bank.charges).toHaveLength(1);
    expect(orders.orders[0].status).toBe('paid');
  });

  it('a crash between the charge and the rows is repaired by the retry without a second debit', async () => {
    orders.failRowsOnce = true;
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({
      code: ApiErrorCode.BIDKEA_PENDING,
    });
    expect(bank.charges).toHaveLength(1);
    expect(orders.orders[0].status).toBe('pending');
    expect(orders.inventory).toHaveLength(0);

    const retry = await service.checkout(BUYER, {
      key: 'k1',
      lines,
      expectedTotal: 380,
    });

    expect(retry.total).toBe(380);
    expect(bank.charges).toHaveLength(1);
    expect(orders.orders[0].status).toBe('paid');
    expect(orders.inventory).toHaveLength(2);
  });

  it('an edition line is always one unit and carries its run into the order', async () => {
    const result = await service.checkout(BUYER, {
      key: 'k1',
      lines: [
        { slug: 'lapras', qty: 3 },
        { slug: 'lamp', qty: 2 },
      ],
      expectedTotal: 280,
    });

    expect(result.total).toBe(200 + 80);
    expect(orders.pendingInputs[0].lines).toEqual([
      { pieceId: 4, qty: 1, unitPrice: 200, editionId: 9 },
      { pieceId: 2, qty: 2, unitPrice: 40 },
    ]);
    expect(orders.inventory[0]).toMatchObject({
      itemData: 'ws:/lapras',
      amount: 1,
    });
    // The client's retry with the qty it sent is still the same basket.
    const again = await service.checkout(BUYER, {
      key: 'k1',
      lines: [
        { slug: 'lapras', qty: 3 },
        { slug: 'lamp', qty: 2 },
      ],
      expectedTotal: 280,
    });
    expect(again.replayed).toBe(true);
    expect(bank.charges).toHaveLength(1);
  });

  it.each([
    ['soldOut', ApiErrorCode.BIDKEA_EDITION_SOLD_OUT],
    ['closed', ApiErrorCode.BIDKEA_EDITION_CLOSED],
    ['owned', ApiErrorCode.BIDKEA_EDITION_OWNED],
  ] as const)(
    'a %s edition refuses the whole payment, naming the piece, before any money moves',
    async (reason, code) => {
      orders.refuse.set(4, reason);

      const refused = service.checkout(BUYER, {
        key: 'k1',
        lines: [
          { slug: 'lamp', qty: 2 },
          { slug: 'lapras', qty: 1 },
        ],
        expectedTotal: 280,
      });

      await expect(refused).rejects.toMatchObject({ code });
      await expect(refused).rejects.toThrow(/: lapras$/);
      expect(bank.credit).not.toHaveBeenCalled();
      expect(orders.orders).toHaveLength(0);
      expect(orders.inventory).toHaveLength(0);
    },
  );

  it('a changed price is refused before any order or money (RF-26)', async () => {
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 370 }),
    ).rejects.toMatchObject({
      code: ApiErrorCode.BIDKEA_PRICE_CHANGED,
      message: 'Prices changed: 380',
    });
    expect(orders.orders).toHaveLength(0);
    expect(bank.credit).not.toHaveBeenCalled();
  });

  it('an uncharged retry after a price move is cancelled with PRICE_CHANGED, never charged at the old total (W-M2)', async () => {
    bank.failWith = new Error('connection reset');
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PENDING });

    bank.failWith = null;
    pieces.rows[0] = piece(1, 'piano', 350);
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({
      code: ApiErrorCode.BIDKEA_PRICE_CHANGED,
      message: 'Prices changed: 430',
    });
    expect(bank.charges).toHaveLength(0);
    expect(orders.orders[0].status).toBe('cancelled');
    // The key is spent: the client pays the new total with a new key.
    const fresh = await service.checkout(BUYER, {
      key: 'k2',
      lines,
      expectedTotal: 430,
    });
    expect(fresh.total).toBe(430);
    expect(bank.charges).toEqual([{ amount: 430, key: expect.any(String) }]);
  });

  it('a charged pending order is completed at its stored total after a price move, never re-priced (W-M2)', async () => {
    orders.failRowsOnce = true;
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PENDING });

    pieces.rows[0] = piece(1, 'piano', 350);
    const retry = await service.checkout(BUYER, {
      key: 'k1',
      lines,
      expectedTotal: 380,
    });
    expect(retry).toMatchObject({ total: 380, replayed: true });
    expect(bank.charges).toEqual([{ amount: 380, key: expect.any(String) }]);
    expect(orders.orders[0].status).toBe('paid');
    expect(orders.inventory).toHaveLength(2);
  });

  it('a retry at unchanged prices still replays the charge, whatever expectedTotal it carries', async () => {
    bank.failWith = new Error('connection reset');
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PENDING });

    bank.failWith = null;
    const retry = await service.checkout(BUYER, {
      key: 'k1',
      lines,
      expectedTotal: 999,
    });
    expect(retry.total).toBe(380);
    expect(bank.charges).toHaveLength(1);
  });

  it('a refusal on the retry of a charged order completes it instead of cancelling it (W-M3)', async () => {
    orders.failRowsOnce = true;
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PENDING });

    // The buyer's main account is gone before the retry: StarBank refuses before its replay check.
    bank.failWith = new Error('Player x has no main StarBank account');
    const retry = await service.checkout(BUYER, {
      key: 'k1',
      lines,
      expectedTotal: 380,
    });
    expect(retry).toMatchObject({ total: 380, replayed: true });
    expect(orders.orders[0].status).toBe('paid');
    expect(bank.charges).toHaveLength(1);
    expect(orders.inventory).toHaveLength(2);
  });

  it('a cancelled order whose own charge landed later is completed, without a new charge (W-M3)', async () => {
    bank.balance = 10;
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_SHORT_BALANCE });
    const order = orders.orders[0];
    expect(order.status).toBe('cancelled');

    // A same-key request that raced the refusal: its charge commits after the cancel.
    bank.byKey.set(`bidkea:${order.code}`, 555);
    await service.listOrders(BUYER);

    expect(order).toMatchObject({ status: 'paid', txId: 555 });
    expect(orders.inventory).toHaveLength(2);
    expect(bank.credit).toHaveBeenCalledTimes(1);
    const retry = await service.checkout(BUYER, {
      key: 'k1',
      lines,
      expectedTotal: 380,
    });
    expect(retry.replayed).toBe(true);
  });

  it('a same-key retry of a cancelled order with its own ledger row completes it (W-M3)', async () => {
    bank.balance = 10;
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_SHORT_BALANCE });
    bank.byKey.set(`bidkea:${orders.orders[0].code}`, 556);

    const retry = await service.checkout(BUYER, {
      key: 'k1',
      lines,
      expectedTotal: 380,
    });
    expect(retry).toMatchObject({ total: 380, replayed: true });
    expect(orders.orders[0]).toMatchObject({ status: 'paid', txId: 556 });
    expect(bank.credit).toHaveBeenCalledTimes(1);
  });

  it.each([
    'Source account not found',
    'Destination account not found',
    'Balance exceeds the supported range',
    'Invalid transfer amount or accounts',
    'Amount must be a positive number',
    'House account "Bidkea" (service) does not exist. Run `pnpm run seed:house-accounts`.',
  ])(
    'a permanent StarBank refusal «%s» cancels the order and answers BIDKEA_FAILED (W-M5)',
    async (message) => {
      bank.failWith = Object.assign(new Error(message), { status: 400 });
      await expect(
        service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
      ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_FAILED });
      expect(orders.orders[0].status).toBe('cancelled');
      expect(bank.charges).toHaveLength(0);
    },
  );

  it('an archived house account is a permanent refusal (W-M5)', async () => {
    bank.failWith = new ConflictError(
      ApiErrorCode.BANK_ACCOUNT_ARCHIVED,
      'Destination account is archived',
    );
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_FAILED });
    expect(orders.orders[0].status).toBe('cancelled');
  });

  it('a key conflict inside StarBank stays pending: a ledger row already holds the key (W-M5)', async () => {
    bank.failWith = new ConflictError(
      ApiErrorCode.BANK_IDEMPOTENCY_CONFLICT,
      'Idempotency key belongs to a different operation',
    );
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PENDING });
    expect(orders.orders[0].status).toBe('pending');
  });

  it('permanentRefusal knows only the documented messages', () => {
    expect(permanentRefusal(new Error('Insufficient balance'))).toBe(
      ApiErrorCode.BIDKEA_SHORT_BALANCE,
    );
    expect(permanentRefusal(new Error('Transaction failed'))).toBeNull();
    expect(permanentRefusal(new Error('connection reset'))).toBeNull();
    expect(permanentRefusal(null)).toBeNull();
  });

  it('a StarBank failure that is not a definitive refusal leaves the order pending (W1)', async () => {
    bank.failWith = Object.assign(new Error('Transaction failed'), {
      status: 400,
    });
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PENDING });
    expect(orders.orders[0].status).toBe('pending');
  });

  it('loading the orders completes a charged pending order from its ledger row, without charging again (W2)', async () => {
    orders.failRowsOnce = true;
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PENDING });
    expect(bank.credit).toHaveBeenCalledTimes(1);

    await service.listOrders(BUYER);

    expect(bank.credit).toHaveBeenCalledTimes(1);
    expect(bank.charges).toHaveLength(1);
    expect(orders.orders[0]).toMatchObject({ status: 'paid', txId: 100 });
    expect(orders.inventory).toHaveLength(2);
    // The client's late same-key retry replays the paid order.
    const retry = await service.checkout(BUYER, {
      key: 'k1',
      lines,
      expectedTotal: 380,
    });
    expect(retry.replayed).toBe(true);
    expect(bank.charges).toHaveLength(1);
  });

  it('loading the orders leaves an uncharged pending order alone', async () => {
    bank.failWith = new Error('connection reset');
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PENDING });

    await service.listOrders(BUYER);

    expect(bank.credit).toHaveBeenCalledTimes(1);
    expect(orders.orders[0].status).toBe('pending');
    expect(orders.inventory).toHaveLength(0);
  });

  /** A first attempt whose outcome was unknown: the order stays pending, its mark cleared. */
  async function pendingAfterLostReply(): Promise<OrderRow> {
    bank.failWith = new Error('connection reset');
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PENDING });
    bank.failWith = null;
    bank.credit.mockClear();
    return orders.orders[0];
  }

  it('a retry whose charge is already in the ledger completes it and never debits again (N-MAIN)', async () => {
    const order = await pendingAfterLostReply();
    // The charge landed (its reply was lost) from a main account the buyer has since replaced:
    // StarBank's key is unique per paying account, so a new debit would not be deduped.
    bank.byKey.set(`bidkea:${order.code}`, 700);

    const retry = await service.checkout(BUYER, {
      key: 'k1',
      lines,
      expectedTotal: 380,
    });

    expect(retry).toMatchObject({ total: 380, replayed: true });
    expect(orders.chargeOf).toHaveBeenCalledWith(order.id);
    expect(bank.credit).not.toHaveBeenCalled();
    expect(order).toMatchObject({ status: 'paid', txId: 700 });
    expect(orders.inventory).toHaveLength(2);
    expect(orders.marks.has(order.id)).toBe(false);
  });

  it('a same-key request while the debit is in flight answers PENDING, never debits and never cancels, even when prices moved (N-RACE)', async () => {
    const { inDebit, release } = bank.holdDebit();
    const first = service.checkout(BUYER, {
      key: 'k1',
      lines,
      expectedTotal: 380,
    });
    await inDebit;
    const order = orders.orders[0];

    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PENDING });
    pieces.rows[0] = piece(1, 'piano', 350);
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PENDING });
    expect(order.status).toBe('pending');
    expect(bank.credit).toHaveBeenCalledTimes(1);

    release();
    await expect(first).resolves.toMatchObject({
      total: 380,
      replayed: false,
    });
    expect(order).toMatchObject({ status: 'paid', txId: 100 });
    expect(bank.charges).toHaveLength(1);
    expect(orders.inventory).toHaveLength(2);
    expect(orders.marks.has(order.id)).toBe(false);
  });

  it('a refusal never cancels an order another request is charging (N-RACE)', async () => {
    bank.balance = 10;
    // Right after this request clears its own mark, a same-key request marks the order for its debit.
    orders.releaseCharge.mockImplementationOnce(async (orderId: number) => {
      orders.marks.delete(orderId);
      await orders.claimCharge(orderId);
    });

    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PENDING });
    const order = orders.orders[0];
    expect(order.status).toBe('pending');

    // The other request's debit lands: the next retry completes the order without a debit.
    bank.byKey.set(`bidkea:${order.code}`, 800);
    bank.credit.mockClear();
    const retry = await service.checkout(BUYER, {
      key: 'k1',
      lines,
      expectedTotal: 380,
    });
    expect(retry.replayed).toBe(true);
    expect(order).toMatchObject({ status: 'paid', txId: 800 });
    expect(bank.credit).not.toHaveBeenCalled();
  });

  it('a crashed request leaves a mark that holds off retries until it is stale, then the order is charged once (N-RACE)', async () => {
    const order = await pendingAfterLostReply();
    // A same-key request marked the order and its process died before the debit.
    await orders.claimCharge(order.id);

    orders.clock += CHARGE_MARK_STALE_SECONDS - 1;
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PENDING });
    pieces.rows[0] = piece(1, 'piano', 350);
    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PENDING });
    expect(order.status).toBe('pending');
    expect(bank.credit).not.toHaveBeenCalled();

    pieces.rows[0] = piece(1, 'piano', 300);
    orders.clock += 1;
    const retry = await service.checkout(BUYER, {
      key: 'k1',
      lines,
      expectedTotal: 380,
    });
    expect(retry).toMatchObject({ total: 380, replayed: true });
    expect(orders.chargeOf).toHaveBeenCalledWith(order.id);
    expect(bank.credit).toHaveBeenCalledTimes(1);
    expect(bank.charges).toHaveLength(1);
    expect(order.status).toBe('paid');
  });

  it('a stale mark falls back to the ledger: a charge that landed before the crash completes without a debit (N-RACE)', async () => {
    const order = await pendingAfterLostReply();
    await orders.claimCharge(order.id);
    bank.byKey.set(`bidkea:${order.code}`, 901);
    orders.clock += CHARGE_MARK_STALE_SECONDS;

    const retry = await service.checkout(BUYER, {
      key: 'k1',
      lines,
      expectedTotal: 380,
    });

    expect(retry).toMatchObject({ total: 380, replayed: true });
    expect(orders.chargeOf).toHaveBeenCalledWith(order.id);
    expect(bank.credit).not.toHaveBeenCalled();
    expect(order).toMatchObject({ status: 'paid', txId: 901 });
  });

  it('a stale mark with moved prices and no ledger row is cancelled with PRICE_CHANGED (N-RACE)', async () => {
    const order = await pendingAfterLostReply();
    await orders.claimCharge(order.id);
    orders.clock += CHARGE_MARK_STALE_SECONDS;
    pieces.rows[0] = piece(1, 'piano', 350);

    await expect(
      service.checkout(BUYER, { key: 'k1', lines, expectedTotal: 380 }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BIDKEA_PRICE_CHANGED });
    expect(order.status).toBe('cancelled');
    expect(bank.credit).not.toHaveBeenCalled();
  });

  it('order codes are random, 11 characters, never ambiguous', () => {
    const codes = new Set(Array.from({ length: 200 }, newOrderCode));
    expect(codes.size).toBe(200);
    for (const c of codes) expect(c).toMatch(/^BK-[A-HJ-NP-Z2-9]{8}$/);
  });
});
