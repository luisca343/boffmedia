import { BasketService, type GiftContext } from './basket.service';
import * as catalogue from '../catalogue';

describe('BasketService.quote', () => {
  const service = new BasketService();
  const NOW = new Date('2026-12-25T12:00:00.000Z');

  it('prices known garments at list price and totals the ok lines', () => {
    const q = service.quote(
      [{ garmentId: 'luffy-torso' }, { garmentId: 'sayori-pies' }],
      [],
      NOW,
    );
    expect(q.lines.map((l) => l.status)).toEqual(['ok', 'ok']);
    const sum = q.lines.reduce((s, l) => s + l.price, 0);
    expect(q.total).toBe(sum);
    expect(q.lines[0].price).toBe(q.lines[0].listPrice);
  });

  it('marks unknown garments and excludes them from the total', () => {
    const q = service.quote([{ garmentId: 'nope' }], [], NOW);
    expect(q.lines[0]).toMatchObject({ status: 'unknown', price: 0 });
    expect(q.total).toBe(0);
  });

  it('marks owned garments and excludes them from the total', () => {
    const q = service.quote(
      [{ garmentId: 'luffy-torso' }, { garmentId: 'luffy-piernas' }],
      new Set(['luffy-torso']),
      NOW,
    );
    expect(q.lines.map((l) => l.status)).toEqual(['owned', 'ok']);
    expect(q.total).toBe(q.lines[1].price);
  });

  describe('sale window edges', () => {
    const START = '2026-12-20T00:00:00.000Z';
    const END = '2026-12-30T00:00:00.000Z';
    let original: catalogue.PbCollectionDef;

    beforeEach(() => {
      original = { ...catalogue.PB_COLLECTIONS[0] };
      (catalogue.PB_COLLECTIONS as catalogue.PbCollectionDef[]).splice(0, 1, {
        ...original,
        saleStart: START,
        saleEnd: END,
      });
    });
    afterEach(() => {
      (catalogue.PB_COLLECTIONS as catalogue.PbCollectionDef[]).splice(
        0,
        1,
        original,
      );
    });

    const status = (iso: string) =>
      service.quote([{ garmentId: 'luffy-torso' }], [], new Date(iso)).lines[0]
        .status;

    it('is unknown before the start, ok at the start, ok just before the end, ended at the end', () => {
      expect(status('2026-12-19T23:59:59.999Z')).toBe('unknown');
      expect(status(START)).toBe('ok');
      expect(status('2026-12-29T23:59:59.999Z')).toBe('ok');
      expect(status(END)).toBe('ended');
    });

    it('an archived garment is never quoted, as a purchase or as a gift', () => {
      const archived = new Date('2027-06-01T00:00:00.000Z');
      const buy = service.quote([{ garmentId: 'luffy-torso' }], [], archived);
      expect(buy.lines[0]).toMatchObject({ status: 'ended' });
      expect(buy.total).toBe(0);
      const FRIEND = '0b6f7c1e-9d7a-4a44-8d11-52d7e1c0c001';
      const gift = service.quote(
        [{ garmentId: 'luffy-torso', giftTo: FRIEND }],
        [],
        archived,
        {
          payer: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
          recipients: new Set([FRIEND]),
          recipientOwned: new Set(),
        },
      );
      expect(gift.lines[0]).toMatchObject({ status: 'invalid' });
      expect(gift.total).toBe(0);
    });

    it('owned wins over ended', () => {
      const q = service.quote(
        [{ garmentId: 'luffy-torso' }],
        ['luffy-torso'],
        new Date(END),
      );
      expect(q.lines[0].status).toBe('owned');
    });
  });

  describe('set price', () => {
    // Realistic prices, swapped in for the placeholder ones: list 120 + 200 + 90 = 410, set 330.
    const PRICES: Record<string, number> = {
      'luffy-cabeza': 120,
      'luffy-torso': 200,
      'luffy-piernas': 90,
    };
    const SHARES = {
      'luffy-cabeza': 95,
      'luffy-torso': 165,
      'luffy-piernas': 70,
    };
    let originalGarments: catalogue.PbGarmentDef[];
    let originalSets: catalogue.PbSetDef[];
    let originalCollection: catalogue.PbCollectionDef;

    beforeEach(() => {
      originalGarments = [...catalogue.PB_GARMENTS];
      originalSets = [...catalogue.PB_SETS];
      originalCollection = { ...catalogue.PB_COLLECTIONS[0] };
      const garments = catalogue.PB_GARMENTS as catalogue.PbGarmentDef[];
      garments.splice(
        0,
        garments.length,
        ...originalGarments.map((g) =>
          g.id in PRICES ? { ...g, price: PRICES[g.id] } : g,
        ),
      );
      const sets = catalogue.PB_SETS as catalogue.PbSetDef[];
      sets.splice(
        0,
        sets.length,
        ...originalSets.map((s) =>
          s.id === 'luffy' ? { ...s, price: 330 } : s,
        ),
      );
    });
    afterEach(() => {
      (catalogue.PB_GARMENTS as catalogue.PbGarmentDef[]).splice(
        0,
        catalogue.PB_GARMENTS.length,
        ...originalGarments,
      );
      (catalogue.PB_SETS as catalogue.PbSetDef[]).splice(
        0,
        catalogue.PB_SETS.length,
        ...originalSets,
      );
      (catalogue.PB_COLLECTIONS as catalogue.PbCollectionDef[]).splice(
        0,
        1,
        originalCollection,
      );
    });

    const ids = (...xs: string[]) => xs.map((garmentId) => ({ garmentId }));
    const all = ['luffy-cabeza', 'luffy-torso', 'luffy-piernas'];

    it('charges each piece its share when the whole set is in the basket', () => {
      const q = service.quote(ids(...all), [], NOW);
      expect(q.lines.map((l) => l.price)).toEqual([95, 165, 70]);
      expect(q.lines.map((l) => l.listPrice)).toEqual([120, 200, 90]);
      expect(q.total).toBe(330);
      expect(q.sets).toEqual([{ setId: 'luffy', saved: 80 }]);
    });

    it('prices a partly owned set: the owned piece is not charged, the rest pay their shares', () => {
      const q = service.quote(
        ids('luffy-torso', 'luffy-piernas'),
        ['luffy-cabeza'],
        NOW,
      );
      expect(q.lines.map((l) => l.price)).toEqual([
        SHARES['luffy-torso'],
        SHARES['luffy-piernas'],
      ]);
      expect(q.total).toBe(235);
      expect(q.sets).toEqual([{ setId: 'luffy', saved: 55 }]);
    });

    it('ignores ownership of other garments', () => {
      const q = service.quote(ids('luffy-torso'), ['sayori-torso'], NOW);
      expect(q.lines[0].price).toBe(200);
      expect(q.sets).toEqual([]);
    });

    it('keeps list prices while one piece is missing', () => {
      const q = service.quote(ids('luffy-cabeza', 'luffy-torso'), [], NOW);
      expect(q.lines.map((l) => l.price)).toEqual([120, 200]);
      expect(q.total).toBe(320);
      expect(q.sets).toEqual([]);
    });

    it('does not count an owned line in the basket as a missing piece', () => {
      const q = service.quote(ids(...all), new Set(['luffy-cabeza']), NOW);
      expect(q.lines.map((l) => l.status)).toEqual(['owned', 'ok', 'ok']);
      expect(q.total).toBe(235);
    });

    it('never discounts a set whose collection has ended', () => {
      (catalogue.PB_COLLECTIONS as catalogue.PbCollectionDef[]).splice(0, 1, {
        ...originalCollection,
        saleEnd: '2026-12-01T00:00:00.000Z',
      });
      const q = service.quote(ids(...all), [], NOW);
      expect(q.lines.map((l) => l.status)).toEqual(['ended', 'ended', 'ended']);
      expect(q.total).toBe(0);
      expect(q.sets).toEqual([]);
    });

    it('does not discount a set that is not yet on sale', () => {
      (catalogue.PB_COLLECTIONS as catalogue.PbCollectionDef[]).splice(0, 1, {
        ...originalCollection,
        saleStart: '2027-01-01T00:00:00.000Z',
      });
      const q = service.quote(ids(...all), [], NOW);
      expect(q.sets).toEqual([]);
      expect(q.total).toBe(0);
    });

    it('puts the rounding remainder on the dearest piece', () => {
      (catalogue.PB_SETS as catalogue.PbSetDef[]).splice(
        0,
        1,
        { ...originalSets[0], price: 333 },
        originalSets[1],
      );
      const q = service.quote(ids(...all), [], NOW);
      expect(q.lines.map((l) => l.price)).toEqual([95, 163, 75]);
      expect(q.total).toBe(333);
    });

    it('works with the placeholder prices of the catalogue', () => {
      (catalogue.PB_GARMENTS as catalogue.PbGarmentDef[]).splice(
        0,
        catalogue.PB_GARMENTS.length,
        ...originalGarments,
      );
      (catalogue.PB_SETS as catalogue.PbSetDef[]).splice(
        0,
        catalogue.PB_SETS.length,
        ...originalSets,
      );
      const set = catalogue.PB_SETS[0];
      const q = service.quote(ids(...set.items), [], NOW);
      expect(q.total).toBe(set.price);
      expect(q.sets).toHaveLength(1);
      expect(q.sets[0].saved).toBeGreaterThanOrEqual(0);
    });

    it('prices a single garment outside any set at list price', () => {
      const q = service.quote(ids('a-cabeza'), all, NOW);
      expect(q.lines[0].price).toBe(q.lines[0].listPrice);
      expect(q.sets).toEqual([]);
    });
  });
  describe('gift lines', () => {
    const PAYER = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
    const FRIEND = '0b6f7c1e-9d7a-4a44-8d11-52d7e1c0c001';
    const ctx = (over: Partial<GiftContext> = {}): GiftContext => ({
      payer: PAYER,
      recipients: new Set([FRIEND]),
      recipientOwned: new Set(),
      ...over,
    });

    it('prices at list price and totals like any ok line', () => {
      const q = service.quote(
        [{ garmentId: 'luffy-torso', giftTo: FRIEND }],
        [],
        NOW,
        ctx(),
      );
      expect(q.lines[0]).toMatchObject({ status: 'ok', giftTo: FRIEND });
      expect(q.total).toBe(q.lines[0].listPrice);
    });

    it('is invalid for oneself, for an unknown player and with no context', () => {
      const line = (giftTo: string) => [{ garmentId: 'luffy-torso', giftTo }];
      expect(service.quote(line(PAYER), [], NOW, ctx()).lines[0].status).toBe(
        'invalid',
      );
      expect(
        service.quote(line('nobody'), [], NOW, ctx()).lines[0].status,
      ).toBe('invalid');
      expect(service.quote(line(FRIEND), [], NOW).lines[0].status).toBe(
        'invalid',
      );
    });

    it('is owned when the recipient has it, whatever the giver owns', () => {
      const q = service.quote(
        [{ garmentId: 'luffy-torso', giftTo: FRIEND }],
        ['luffy-torso'],
        NOW,
        ctx({ recipientOwned: new Set([`${FRIEND}|luffy-torso`]) }),
      );
      expect(q.lines[0].status).toBe('owned');
      const mine = service.quote(
        [{ garmentId: 'luffy-torso', giftTo: FRIEND }],
        ['luffy-torso'],
        NOW,
        ctx(),
      );
      expect(mine.lines[0].status).toBe('ok');
    });

    it('never takes a set share and never completes a set', () => {
      const set = catalogue.setById('luffy')!;
      const [first, ...rest] = set.items;
      const asGifts = service.quote(
        set.items.map((garmentId) => ({ garmentId, giftTo: FRIEND })),
        [],
        NOW,
        ctx(),
      );
      expect(asGifts.sets).toEqual([]);
      expect(asGifts.lines.every((l) => l.price === l.listPrice)).toBe(true);
      // The giver owns every other piece: a gift of the last one is still list price.
      const last = service.quote(
        [{ garmentId: first, giftTo: FRIEND }],
        rest,
        NOW,
        ctx(),
      );
      expect(last.sets).toEqual([]);
      expect(last.lines[0].price).toBe(last.lines[0].listPrice);
    });
  });
});
