import { matches, MatchableListing } from './saved-search-match';

const mon = (over: Partial<MatchableListing['mons'][number]> = {}) => ({
  species: 'Garchomp',
  rarity: 'epico',
  shiny: false,
  legendary: false,
  ivs: [31, 31, 31, 31, 31, 31],
  type1: 'dragon',
  type2: 'ground',
  ...over,
});

const listing = (over: Partial<MatchableListing> = {}): MatchableListing => ({
  title: 'Garchomp 6IV',
  kind: 'mon',
  format: 'fixed',
  price: 5000,
  mons: [mon()],
  items: [],
  ...over,
});

describe('saved search matches()', () => {
  it('an empty criteria matches anything', () => {
    expect(matches({}, listing())).toBe(true);
  });

  it('search hits the title, a species or an item name, case-insensitively', () => {
    expect(matches({ search: 'garch' }, listing())).toBe(true);
    expect(matches({ search: 'gible' }, listing({ title: 'Lote' }))).toBe(
      false,
    );
    expect(
      matches(
        { search: 'GARCHOMP' },
        listing({ title: 'Lote', mons: [mon({ species: 'Garchomp' })] }),
      ),
    ).toBe(true);
    expect(
      matches(
        { search: 'bayas' },
        listing({
          kind: 'items',
          title: 'x',
          mons: [],
          items: [{ itemName: 'Bayas Sitrus' }],
        }),
      ),
    ).toBe(true);
  });

  it('kind must be equal', () => {
    expect(matches({ kind: 'mon' }, listing())).toBe(true);
    expect(matches({ kind: 'bundle' }, listing())).toBe(false);
  });

  it('formats must include the listing format', () => {
    expect(matches({ formats: ['fixed', 'offer'] }, listing())).toBe(true);
    expect(matches({ formats: ['auction'] }, listing())).toBe(false);
  });

  it('rarities must include the rarity of one contained mon', () => {
    expect(matches({ rarities: ['epico'] }, listing())).toBe(true);
    expect(matches({ rarities: ['comun'] }, listing())).toBe(false);
  });

  it('types match type1 or type2; a mon without types never matches', () => {
    expect(matches({ types: ['ground'] }, listing())).toBe(true);
    expect(matches({ types: ['fire'] }, listing())).toBe(false);
    expect(
      matches(
        { types: ['dragon'] },
        listing({ mons: [mon({ type1: null, type2: null })] }),
      ),
    ).toBe(false);
  });

  it('flags: shiny, legendary and 6IV each filter', () => {
    expect(matches({ shinyOnly: true }, listing())).toBe(false);
    expect(
      matches({ shinyOnly: true }, listing({ mons: [mon({ shiny: true })] })),
    ).toBe(true);
    expect(matches({ legendaryOnly: true }, listing())).toBe(false);
    expect(
      matches(
        { legendaryOnly: true },
        listing({ mons: [mon({ legendary: true })] }),
      ),
    ).toBe(true);
    expect(matches({ perfectOnly: true }, listing())).toBe(true);
    expect(
      matches(
        { perfectOnly: true },
        listing({ mons: [mon({ ivs: [31, 31, 31, 31, 31, 30] })] }),
      ),
    ).toBe(false);
  });

  it('the mon filters must all hold on the SAME mon', () => {
    const two = listing({
      kind: 'bundle',
      mons: [mon({ shiny: true, rarity: 'comun' }), mon({ rarity: 'epico' })],
    });
    expect(matches({ shinyOnly: true, rarities: ['epico'] }, two)).toBe(false);
    expect(matches({ shinyOnly: true, rarities: ['comun'] }, two)).toBe(true);
  });

  it('a listing with no mon never satisfies a mon filter', () => {
    const items = listing({
      kind: 'items',
      mons: [],
      items: [{ itemName: 'x' }],
    });
    expect(matches({ shinyOnly: true }, items)).toBe(false);
    expect(matches({ types: ['dragon'] }, items)).toBe(false);
  });

  it('priceMin and priceMax bound the price inclusively', () => {
    expect(matches({ priceMax: 5000 }, listing())).toBe(true);
    expect(matches({ priceMax: 4999 }, listing())).toBe(false);
    expect(matches({ priceMin: 5000 }, listing())).toBe(true);
    expect(matches({ priceMin: 5001 }, listing())).toBe(false);
  });
});
