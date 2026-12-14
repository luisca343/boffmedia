import { BasketService } from './basket.service';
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

    it('owned wins over ended', () => {
      const q = service.quote(
        [{ garmentId: 'luffy-torso' }],
        ['luffy-torso'],
        new Date(END),
      );
      expect(q.lines[0].status).toBe('owned');
    });
  });
});
