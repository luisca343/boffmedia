import {
  BONOTAXI_CAP,
  BONOTAXI_EVERY,
  GROUP_SURCHARGE,
  MINIMUM_FARE,
  PRICE_PER_BLOCK,
  priceFor,
  quoteFare,
} from './fare';

describe('quoteFare', () => {
  it('prices a plain trip like priceFor, with no discount', () => {
    expect(quoteFare({ distance: 300, sealed: 0 })).toEqual({
      distance: 300,
      base: priceFor(300),
      distanceFare: priceFor(300) - MINIMUM_FARE,
      riders: 0,
      surcharge: 0,
      discount: 0,
      total: priceFor(300),
      free: false,
      sealed: 0,
    });
  });

  it('rounds a fractional fare up, like the boarding rules always did', () => {
    expect(quoteFare({ distance: 0.5, sealed: 0 }).base).toBe(
      Math.ceil(MINIMUM_FARE + 0.5 * PRICE_PER_BLOCK),
    );
  });

  it('only the 10th trip is free: boxes 0 to 8 pay in full', () => {
    for (let sealed = 0; sealed < BONOTAXI_EVERY - 1; sealed++) {
      expect(quoteFare({ distance: 300, sealed })).toMatchObject({
        free: false,
        discount: 0,
        total: priceFor(300),
      });
    }
  });

  it('with nine boxes sealed, a base under the cap costs nothing', () => {
    expect(
      quoteFare({ distance: 300, sealed: BONOTAXI_EVERY - 1 }),
    ).toMatchObject({ free: true, discount: priceFor(300), total: 0 });
  });

  it('a base exactly at the cap costs nothing', () => {
    // 100 + 2800 * 0.5 = 1500
    const q = quoteFare({ distance: 2800, sealed: 9 });
    expect(q.base).toBe(BONOTAXI_CAP);
    expect(q).toMatchObject({ discount: BONOTAXI_CAP, total: 0 });
  });

  it('a base above the cap charges the remainder', () => {
    // 100 + 3000 * 0.5 = 1600
    expect(quoteFare({ distance: 3000, sealed: 9 })).toMatchObject({
      base: 1600,
      discount: BONOTAXI_CAP,
      total: 100,
      free: true,
    });
  });
});

describe('quoteFare with riders', () => {
  it('adds 60 % of the base, rounded up, per rider', () => {
    const base = priceFor(300);
    const each = Math.ceil(base * GROUP_SURCHARGE);
    for (const riders of [1, 2, 4]) {
      expect(quoteFare({ distance: 300, sealed: 0, riders })).toMatchObject({
        riders,
        surcharge: riders * each,
        total: base + riders * each,
      });
    }
  });

  it('a solo trip is unchanged', () => {
    expect(quoteFare({ distance: 300, sealed: 0, riders: 0 })).toMatchObject({
      surcharge: 0,
      total: priceFor(300),
    });
  });

  it('the Bonotaxi takes off the base only, never the riders share', () => {
    const base = priceFor(300);
    const q = quoteFare({ distance: 300, sealed: 9, riders: 2 });
    expect(q.discount).toBe(base);
    expect(q.total).toBe(2 * Math.ceil(base * GROUP_SURCHARGE));
  });

  it('ignores a negative or fractional rider count', () => {
    expect(quoteFare({ distance: 300, sealed: 0, riders: -3 }).riders).toBe(0);
    expect(quoteFare({ distance: 300, sealed: 0, riders: 1.9 }).riders).toBe(1);
  });
});
