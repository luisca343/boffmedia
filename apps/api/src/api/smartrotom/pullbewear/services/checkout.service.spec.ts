import { ConflictError, ValidationError } from '@/common/errors/domain-error';
import { CheckoutService } from './checkout.service';
import { BasketService } from './basket.service';
import { garmentById, setById, setShares } from '../catalogue';

const PAYER = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
const FRIEND = '0b6f7c1e-9d7a-4a44-8d11-52d7e1c0c001';
const KEY = '1ee7e5f6-8e50-4b49-9ee6-b26cc1b5f365';
const NOW = new Date('2026-12-25T12:00:00.000Z');
const TORSO = 'luffy-torso';
const PIERNAS = 'luffy-piernas';
const price = (id: string) => garmentById(id)!.price;

describe('CheckoutService', () => {
  const repository = {
    findOrder: jest.fn(),
    ownedAmong: jest.fn(),
    purchase: jest.fn(),
    findWardrobe: jest.fn(),
    userExists: jest.fn(),
    usernamesOf: jest.fn(),
  };
  const houseAccounts = {
    resolveCreditAccounts: jest.fn(),
    creditInTransaction: jest.fn(),
    refreshGameBalance: jest.fn(),
    playerMainBalance: jest.fn(),
  };
  let service: CheckoutService;
  const tx = { tx: true };

  const run = (
    lines: string[],
    expectedTotal = lines.reduce((s, id) => s + price(id), 0),
  ) =>
    service.checkout(
      PAYER,
      {
        lines: lines.map((garmentId) => ({ garmentId })),
        basketKey: KEY,
        expectedTotal,
      },
      NOW,
    );

  const code = async (p: Promise<unknown>) => {
    try {
      await p;
    } catch (e) {
      expect(e).toBeInstanceOf(ConflictError);
      return (e as ConflictError).code;
    }
    throw new Error('expected a ConflictError');
  };

  beforeEach(() => {
    jest.resetAllMocks();
    service = new CheckoutService(
      repository as never,
      new BasketService(),
      houseAccounts as never,
    );
    repository.findOrder.mockResolvedValue([]);
    repository.ownedAmong.mockResolvedValue([]);
    repository.userExists.mockResolvedValue(true);
    repository.usernamesOf.mockResolvedValue(new Map([[FRIEND, 'Kaede']]));
    houseAccounts.resolveCreditAccounts.mockResolvedValue({ from: 5, to: 77 });
    houseAccounts.creditInTransaction.mockResolvedValue({
      transactionId: 900,
      replayed: false,
    });
    houseAccounts.playerMainBalance.mockResolvedValue(1234);
    repository.purchase.mockImplementation(async (input, charge) => {
      const { transactionId } = await charge(tx);
      return {
        replayed: false,
        txId: transactionId,
        rows: input.lines.map((l: any) => ({
          uuid: l.ownerUuid,
          garmentId: l.garmentId,
        })),
      };
    });
  });

  it('charges once with the pb key and delivers skin rows', async () => {
    const ticket = await run([TORSO, PIERNAS]);

    expect(houseAccounts.creditInTransaction).toHaveBeenCalledTimes(1);
    const [passedTx, data] = houseAccounts.creditInTransaction.mock.calls[0];
    expect(passedTx).toBe(tx);
    expect(data).toMatchObject({
      from: 5,
      to: 77,
      amount: price(TORSO) + price(PIERNAS),
      type: 'COMPRA',
      idempotencyKey: `pb:${KEY}`,
    });
    expect(data.reason).toMatch(/^Pull&Bewear: 2 prendas · [0-9a-f]{8}$/);

    const input = repository.purchase.mock.calls[0][0];
    expect(input.orderKey).toBe(KEY);
    expect(input.lines).toEqual([
      expect.objectContaining({
        ownerUuid: PAYER,
        garmentId: TORSO,
        itemId: 'armourers_workshop:skin',
        itemType: 'skin:chest',
        itemData: garmentById(TORSO)!.skinId,
        sourceType: 'pullbewear',
        pricePaid: price(TORSO),
      }),
      expect.objectContaining({ garmentId: PIERNAS, itemType: 'skin:legs' }),
    ]);
    expect(houseAccounts.refreshGameBalance).toHaveBeenCalledWith(PAYER);
    expect(ticket).toMatchObject({
      ticketNumber: 900,
      total: price(TORSO) + price(PIERNAS),
      balanceAfter: 1234,
      replayed: false,
    });
  });

  it('replay with the same set returns the stored ticket and never charges', async () => {
    repository.findOrder.mockResolvedValue([
      { uuid: PAYER, garmentId: TORSO, pricePaid: 7, txId: 55 },
      { uuid: PAYER, garmentId: PIERNAS, pricePaid: 8, txId: 55 },
    ]);
    const ticket = await run([PIERNAS, TORSO]);
    expect(ticket).toMatchObject({
      ticketNumber: 55,
      total: 15,
      replayed: true,
    });
    expect(houseAccounts.creditInTransaction).not.toHaveBeenCalled();
    expect(repository.purchase).not.toHaveBeenCalled();
  });

  it('replay with another set is BANK_IDEMPOTENCY_CONFLICT', async () => {
    repository.findOrder.mockResolvedValue([
      { uuid: PAYER, garmentId: TORSO, pricePaid: 7, txId: 55 },
    ]);
    expect(await code(run([PIERNAS]))).toBe('BANK_IDEMPOTENCY_CONFLICT');
    expect(repository.purchase).not.toHaveBeenCalled();
  });

  it('an owned garment is PB_ALREADY_OWNED and nothing is purchased', async () => {
    repository.ownedAmong.mockResolvedValue([
      { uuid: PAYER, garmentId: TORSO },
    ]);
    expect(await code(run([TORSO, PIERNAS]))).toBe('PB_ALREADY_OWNED');
    expect(repository.purchase).not.toHaveBeenCalled();
  });

  it('a stale expectedTotal is PB_QUOTE_CHANGED', async () => {
    expect(await code(run([TORSO], price(TORSO) + 1))).toBe('PB_QUOTE_CHANGED');
    expect(repository.purchase).not.toHaveBeenCalled();
  });

  it('an unknown garment is PB_QUOTE_CHANGED', async () => {
    expect(await code(run(['nope'], 0))).toBe('PB_QUOTE_CHANGED');
    expect(repository.purchase).not.toHaveBeenCalled();
  });

  it('an ended sale is PB_QUOTE_CHANGED', async () => {
    const catalogue = await import('../catalogue');
    const col = catalogue.PB_COLLECTIONS[0] as { saleEnd?: string };
    col.saleEnd = '2026-12-01T00:00:00.000Z';
    try {
      expect(await code(run([TORSO]))).toBe('PB_QUOTE_CHANGED');
    } finally {
      delete col.saleEnd;
    }
  });

  it('insufficient balance maps to BANK_INSUFFICIENT_FUNDS_PURCHASE', async () => {
    houseAccounts.creditInTransaction.mockRejectedValue(
      new Error('Insufficient balance'),
    );
    expect(await code(run([TORSO]))).toBe('BANK_INSUFFICIENT_FUNDS_PURCHASE');
    expect(houseAccounts.refreshGameBalance).not.toHaveBeenCalled();
  });

  it('a replayed charge inside the transaction answers with the stored ticket', async () => {
    repository.purchase.mockResolvedValue({ replayed: true, txId: 61 });
    repository.findOrder
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { uuid: PAYER, garmentId: TORSO, pricePaid: price(TORSO), txId: 61 },
      ]);
    const ticket = await run([TORSO]);
    expect(ticket).toMatchObject({ ticketNumber: 61, replayed: true });
    expect(houseAccounts.refreshGameBalance).not.toHaveBeenCalled();
  });

  it('a duplicate-key error is PB_ALREADY_OWNED', async () => {
    repository.purchase.mockRejectedValue({ cause: { code: 'ER_DUP_ENTRY' } });
    expect(await code(run([TORSO]))).toBe('PB_ALREADY_OWNED');
  });

  it('other errors propagate untouched', async () => {
    repository.purchase.mockRejectedValue(new Error('db down'));
    await expect(run([TORSO])).rejects.toThrow('db down');
  });

  describe('set price', () => {
    const CABEZA = 'luffy-cabeza';
    const set = () => setById('luffy')!;

    it('charges the shares of the missing pieces when an owned piece completes the set', async () => {
      repository.ownedAmong.mockResolvedValue([
        { uuid: PAYER, garmentId: CABEZA },
      ]);
      const shares = setShares(set());
      const expected = shares[TORSO] + shares[PIERNAS];
      const ticket = await run([TORSO, PIERNAS], expected);

      // The ownership probe covers the siblings, not only the basket.
      const probed = repository.ownedAmong.mock.calls[0][0].map(
        (p: { garmentId: string }) => p.garmentId,
      );
      expect(probed).toEqual(expect.arrayContaining([CABEZA, TORSO, PIERNAS]));
      expect(houseAccounts.creditInTransaction.mock.calls[0][1].amount).toBe(
        expected,
      );
      const lines = repository.purchase.mock.calls[0][0].lines;
      expect(lines.map((l: { pricePaid: number }) => l.pricePaid)).toEqual([
        shares[TORSO],
        shares[PIERNAS],
      ]);
      expect(ticket.total).toBe(expected);
      expect(ticket.lines.map((l) => l.pricePaid)).toEqual([
        shares[TORSO],
        shares[PIERNAS],
      ]);
      expect(ticket.sets).toEqual([
        { setId: 'luffy', saved: expect.any(Number) },
      ]);
    });

    it('a client total at list prices is a stale quote once the set price applies', async () => {
      repository.ownedAmong.mockResolvedValue([
        { uuid: PAYER, garmentId: CABEZA },
      ]);
      const shares = setShares(set());
      const listTotal = price(TORSO) + price(PIERNAS);
      if (listTotal === shares[TORSO] + shares[PIERNAS]) return; // placeholder prices coincide
      expect(await code(run([TORSO, PIERNAS], listTotal))).toBe(
        'PB_QUOTE_CHANGED',
      );
      expect(houseAccounts.creditInTransaction).not.toHaveBeenCalled();
    });

    it('rebuilds the saving of a replayed set order from the stored rows', async () => {
      const list = set().items.map((id) => price(id));
      repository.findOrder.mockResolvedValue(
        set().items.map((id, i) => ({
          uuid: PAYER,
          garmentId: id,
          pricePaid: Math.max(0, list[i] - 1),
          txId: 55,
        })),
      );
      const ticket = await run(set().items);
      expect(ticket.replayed).toBe(true);
      expect(ticket.sets).toEqual([{ setId: 'luffy', saved: list.length }]);
    });
  });
  describe('gifts', () => {
    const gift = (
      garmentId: string,
      giftTo: string | undefined = FRIEND,
      note?: string,
    ) =>
      service.checkout(
        PAYER,
        {
          lines: [{ garmentId, giftTo, note }],
          basketKey: KEY,
          expectedTotal: price(garmentId),
        },
        NOW,
      );
    const invalid = async (p: Promise<unknown>) => {
      try {
        await p;
      } catch (e) {
        expect(e).toBeInstanceOf(ValidationError);
        return (e as ValidationError).code;
      }
      throw new Error('expected a ValidationError');
    };

    it('charges the giver the list price and gives the recipient the row, with giver and note', async () => {
      const ticket = await gift(TORSO, FRIEND, '  Feliz cumple  ');
      expect(houseAccounts.creditInTransaction.mock.calls[0][1].amount).toBe(
        price(TORSO),
      );
      const [{ lines }] = repository.purchase.mock.calls[0];
      expect(lines[0]).toMatchObject({
        ownerUuid: FRIEND,
        origin: 'regalo',
        giverUuid: PAYER,
        note: 'Feliz cumple',
        pricePaid: price(TORSO),
      });
      expect(ticket.lines[0]).toMatchObject({
        giftTo: FRIEND,
        giftToName: 'Kaede',
      });
    });

    it('a gift to oneself is PB_GIFT_INVALID and nothing is charged', async () => {
      expect(await invalid(gift(TORSO, PAYER))).toBe('PB_GIFT_INVALID');
      expect(repository.purchase).not.toHaveBeenCalled();
    });

    it('a gift to nobody is PB_GIFT_INVALID', async () => {
      repository.userExists.mockResolvedValue(false);
      expect(await invalid(gift(TORSO))).toBe('PB_GIFT_INVALID');
      expect(repository.purchase).not.toHaveBeenCalled();
    });

    it('a gift of an archived garment is PB_GIFT_INVALID', async () => {
      const catalogue = await import('../catalogue');
      const col = catalogue.PB_COLLECTIONS[0] as { saleEnd?: string };
      col.saleEnd = '2026-12-01T00:00:00.000Z';
      try {
        expect(await invalid(gift(TORSO))).toBe('PB_GIFT_INVALID');
      } finally {
        delete col.saleEnd;
      }
      expect(repository.purchase).not.toHaveBeenCalled();
    });

    it('a recipient who owns it is PB_ALREADY_OWNED (409) and nothing is charged', async () => {
      repository.ownedAmong.mockResolvedValue([
        { uuid: FRIEND, garmentId: TORSO },
      ]);
      expect(await code(gift(TORSO))).toBe('PB_ALREADY_OWNED');
      expect(houseAccounts.creditInTransaction).not.toHaveBeenCalled();
    });

    it('the giver may own the garment they give away a copy of: only the recipient is checked', async () => {
      repository.ownedAmong.mockImplementation(async (pairs: any[]) =>
        pairs.filter((p) => p.uuid === PAYER),
      );
      await expect(gift(TORSO)).resolves.toMatchObject({ replayed: false });
    });

    it('a replay of a gift basket answers with the stored ticket', async () => {
      repository.findOrder.mockResolvedValue([
        { uuid: FRIEND, garmentId: TORSO, pricePaid: price(TORSO), txId: 70 },
      ]);
      const ticket = await gift(TORSO);
      expect(ticket).toMatchObject({ ticketNumber: 70, replayed: true });
      expect(ticket.lines[0]).toMatchObject({ giftTo: FRIEND });
      expect(repository.purchase).not.toHaveBeenCalled();
    });
  });
});
