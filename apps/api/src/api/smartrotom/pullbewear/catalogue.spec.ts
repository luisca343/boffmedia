import {
  CARRIER_ITEM,
  PB_COLLECTIONS,
  PB_GARMENTS,
  PB_SLOTS,
  saleState,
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
});
