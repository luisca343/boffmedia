import {
  CARRIER_ITEM,
  PB_COLLECTIONS,
  PB_GARMENTS,
  PB_SETS,
  PB_SLOTS,
  daysLeft,
  quoteScope,
  saleState,
  setShares,
  skinTypeFor,
} from './catalogue';

describe('pullbewear catalogue', () => {
  it('has unique garment ids, collection ids and refs per garment', () => {
    const ids = PB_GARMENTS.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    const cols = PB_COLLECTIONS.map((c) => c.id);
    expect(new Set(cols).size).toBe(cols.length);
    const skins = PB_GARMENTS.map((g) => g.skinId);
    expect(new Set(skins).size).toBe(skins.length);
  });

  it('has the 8 Personajes garments', () => {
    expect(PB_GARMENTS.map((g) => g.id)).toEqual([
      'a-cabeza',
      'luffy-cabeza',
      'luffy-torso',
      'luffy-piernas',
      'sayori-cabeza',
      'sayori-torso',
      'sayori-piernas',
      'sayori-pies',
    ]);
  });

  it.each(PB_GARMENTS.map((g) => [g.id, g] as const))(
    '%s is well formed',
    (_id, g) => {
      expect(Number.isInteger(g.price)).toBe(true);
      expect(g.price).toBeGreaterThan(0);
      expect(PB_COLLECTIONS.some((c) => c.id === g.collectionId)).toBe(true);
      expect(PB_SLOTS).toContain(g.slot);
      expect(skinTypeFor(g.slot)).toBeTruthy();
      expect(g.id.length).toBeLessThanOrEqual(48);
      expect(g.skinId.trim()).not.toBe('');
      expect(g.ref.trim()).not.toBe('');
    },
  );

  it('maps slots to bare AW skin types', () => {
    expect(PB_SLOTS.map(skinTypeFor)).toEqual([
      'head',
      'chest',
      'legs',
      'feet',
    ]);
    expect(CARRIER_ITEM).toBe('armourers_workshop:skin');
  });

  describe('sets', () => {
    it('has the two launch sets, each inside one collection', () => {
      expect(PB_SETS.map((s) => s.id)).toEqual(['luffy', 'sayori']);
      for (const set of PB_SETS) {
        expect(PB_COLLECTIONS.some((c) => c.id === set.collectionId)).toBe(
          true,
        );
        const pieces = set.items.map((id) =>
          PB_GARMENTS.find((g) => g.id === id),
        );
        expect(pieces.every(Boolean)).toBe(true);
        expect(pieces.every((g) => g!.collectionId === set.collectionId)).toBe(
          true,
        );
        expect(Number.isInteger(set.price)).toBe(true);
        expect(set.price).toBeGreaterThanOrEqual(0);
        expect(set.name.startsWith('PLACEHOLDER')).toBe(true);
      }
    });

    it('never shares a garment between two sets', () => {
      const all = PB_SETS.flatMap((s) => s.items);
      expect(new Set(all).size).toBe(all.length);
    });

    it.each(PB_SETS.map((s) => [s.id, s] as const))(
      '%s: shares add up to the set price',
      (_id, set) => {
        const shares = setShares(set);
        expect(Object.keys(shares).sort()).toEqual([...set.items].sort());
        expect(Object.values(shares).reduce((a, b) => a + b, 0)).toBe(
          set.price,
        );
        expect(Object.values(shares).every((n) => n > 0)).toBe(true);
      },
    );

    it('shares are proportional to list prices, rounded to 5, remainder on the dearest', () => {
      const garments = [
        { id: 'a', price: 120 },
        { id: 'b', price: 200 },
        { id: 'c', price: 90 },
      ];
      // 410 list, set 330: a 96.6 -> 95, b 160.98 -> 160, c 72.4 -> 70; remainder +5 on b.
      expect(
        setShares({ price: 330, items: ['a', 'b', 'c'] }, garments),
      ).toEqual({ a: 95, b: 165, c: 70 });
      // set 333: a 97.5 -> 95, b 162.4 -> 160, c 73.1 -> 75; remainder +3 on b.
      expect(
        setShares({ price: 333, items: ['a', 'b', 'c'] }, garments),
      ).toEqual({ a: 95, b: 163, c: 75 });
    });

    it('quoteScope adds the siblings of a set piece', () => {
      expect(quoteScope(['luffy-torso']).sort()).toEqual(
        [...PB_SETS[0].items].sort(),
      );
      expect(quoteScope(['a-cabeza'])).toEqual(['a-cabeza']);
    });
  });

  describe('saleState', () => {
    const c = {
      saleStart: '2026-12-20T00:00:00.000Z',
      saleEnd: '2026-12-30T00:00:00.000Z',
    };
    it('is upcoming before, on from the start instant, ended from the end instant', () => {
      expect(saleState(c, new Date('2026-12-19T23:59:59.999Z'))).toBe(
        'upcoming',
      );
      expect(saleState(c, new Date('2026-12-20T00:00:00.000Z'))).toBe('on');
      expect(saleState(c, new Date('2026-12-29T23:59:59.999Z'))).toBe('on');
      expect(saleState(c, new Date('2026-12-30T00:00:00.000Z'))).toBe('ended');
    });
    it('is on without a window', () => {
      expect(saleState({}, new Date())).toBe('on');
    });
  });

  describe('archive date edges', () => {
    const c = { saleEnd: '2026-12-30T00:00:00.000Z' };
    it('ends today: still on, one day left, until the end instant', () => {
      const lastHours = new Date('2026-12-29T18:00:00.000Z');
      expect(saleState(c, lastHours)).toBe('on');
      expect(daysLeft(c, lastHours)).toBe(1);
      expect(daysLeft(c, new Date('2026-12-29T23:59:59.999Z'))).toBe(1);
    });
    it('ended yesterday: archived, no days left, and it never reopens', () => {
      const after = new Date('2026-12-31T00:00:00.000Z');
      expect(saleState(c, after)).toBe('ended');
      expect(daysLeft(c, after)).toBeNull();
      expect(saleState(c, new Date('2030-01-01T00:00:00.000Z'))).toBe('ended');
    });
    it('rounds days up while the sale runs', () => {
      expect(daysLeft(c, new Date('2026-12-27T12:00:00.000Z'))).toBe(3);
      expect(daysLeft(c, new Date('2026-12-28T00:00:00.000Z'))).toBe(2);
    });
    it('permanent: on forever, no days left', () => {
      const forever = new Date('2099-01-01T00:00:00.000Z');
      expect(saleState({}, forever)).toBe('on');
      expect(daysLeft({}, forever)).toBeNull();
    });
  });
});
