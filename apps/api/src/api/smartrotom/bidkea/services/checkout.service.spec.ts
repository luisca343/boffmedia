import { ConflictError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { BidkeaCheckoutService, newOrderCode } from './checkout.service';
import type {
  DeliveryRowInput,
  IBidkeaOrdersRepository,
  OrderRow,
  PendingOrderInput,
} from '../repositories/interfaces/orders.repository.interface';
import type {
  IBidkeaPiecesRepository,
  PieceRow,
} from '../repositories/interfaces/pieces.repository.interface';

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

class FakeOrders implements IBidkeaOrdersRepository {
  orders: OrderRow[] = [];
  inventory: (DeliveryRowInput & { orderId: number })[] = [];
  failRowsOnce = false;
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
      lines: input.lines.map((l, i) => ({
        ...l,
        id: i + 1,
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
    return order;
  }
  async cancel(orderId: number) {
    const order = this.orders.find((o) => o.id === orderId)!;
    if (order.status === 'pending') order.status = 'cancelled';
  }
  listPendingByBuyer = async () => [];
  listDeliveredLast20 = async () => [];
}

/** A StarBank that dedupes on the idempotency key, like the real ledger. */
class FakeBank {
  balance = 1000;
  charges: { amount: number; key: string }[] = [];
  private byKey = new Map<string, number>();
  failWith: any = null;

  credit = jest.fn(
    async (
      _acc: unknown,
      _uuid: string,
      amount: number,
      _t: unknown,
      _r: string,
      key: string,
    ) => {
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
  let bank: FakeBank;
  let service: BidkeaCheckoutService;
  const logger = { error: jest.fn(), warn: jest.fn() } as any;

  beforeEach(() => {
    pieces = new FakePieces([
      piece(1, 'piano', 300),
      piece(2, 'lamp', 40),
      piece(3, 'old', 10, false),
    ]);
    orders = new FakeOrders();
    bank = new FakeBank();
    service = new BidkeaCheckoutService(logger, pieces, orders, bank as any);
  });

  const lines = [
    { slug: 'piano', qty: 1 },
    { slug: 'lamp', qty: 2 },
  ];

  it('prices from the catalogue and writes one delivery row per line', async () => {
    const result = await service.checkout(BUYER, { key: 'k1', lines });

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
    const first = await service.checkout(BUYER, { key: 'k1', lines });
    const second = await service.checkout(BUYER, { key: 'k1', lines });

    expect(second.orderCode).toBe(first.orderCode);
    expect(second.replayed).toBe(true);
    expect(bank.charges).toHaveLength(1);
    expect(orders.orders).toHaveLength(1);
    expect(orders.inventory).toHaveLength(2);
  });

  it('the same key with another basket is a conflict and charges nothing more', async () => {
    await service.checkout(BUYER, { key: 'k1', lines });
    await expect(
      service.checkout(BUYER, { key: 'k1', lines: [{ slug: 'lamp', qty: 1 }] }),
    ).rejects.toMatchObject({ code: ApiErrorCode.BANK_IDEMPOTENCY_CONFLICT });
    expect(bank.charges).toHaveLength(1);
  });

  it('a short balance never charges, cancels the order and writes no rows', async () => {
    bank.balance = 10;

    await expect(
      service.checkout(BUYER, { key: 'k1', lines }),
    ).rejects.toMatchObject({
      code: ApiErrorCode.BIDKEA_SHORT_BALANCE,
    });

    expect(bank.charges).toHaveLength(0);
    expect(orders.orders[0].status).toBe('cancelled');
    expect(orders.inventory).toHaveLength(0);
    // A cancelled key stays refused: a new attempt needs a new key.
    await expect(
      service.checkout(BUYER, { key: 'k1', lines }),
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
      service.checkout(BUYER, { key: 'k1', lines }),
    ).rejects.toMatchObject({
      code: ApiErrorCode.BIDKEA_NO_ACCOUNT,
    });
    expect(orders.orders[0].status).toBe('cancelled');
  });

  it('an unknown charge failure leaves the order pending for a same-key retry', async () => {
    bank.failWith = new Error('connection reset');
    await expect(
      service.checkout(BUYER, { key: 'k1', lines }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(orders.orders[0].status).toBe('pending');

    bank.failWith = null;
    const retry = await service.checkout(BUYER, { key: 'k1', lines });
    expect(retry.replayed).toBe(true);
    expect(bank.charges).toHaveLength(1);
    expect(orders.orders[0].status).toBe('paid');
  });

  it('a crash between the charge and the rows is repaired by the retry without a second debit', async () => {
    orders.failRowsOnce = true;
    await expect(
      service.checkout(BUYER, { key: 'k1', lines }),
    ).rejects.toMatchObject({
      code: ApiErrorCode.BIDKEA_FAILED,
    });
    expect(bank.charges).toHaveLength(1);
    expect(orders.orders[0].status).toBe('pending');
    expect(orders.inventory).toHaveLength(0);

    const retry = await service.checkout(BUYER, { key: 'k1', lines });

    expect(retry.total).toBe(380);
    expect(bank.charges).toHaveLength(1);
    expect(orders.orders[0].status).toBe('paid');
    expect(orders.inventory).toHaveLength(2);
  });

  it('order codes are random, 11 characters, never ambiguous', () => {
    const codes = new Set(Array.from({ length: 200 }, newOrderCode));
    expect(codes.size).toBe(200);
    for (const c of codes) expect(c).toMatch(/^BK-[A-HJ-NP-Z2-9]{8}$/);
  });
});
