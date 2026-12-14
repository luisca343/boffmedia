import {
  AmbienteEntry,
  CatalogueEntry,
  CatalogueError,
  CatalogueFile,
  LoadOptions,
  loadCatalogue,
} from './seed-bidkea';
import type {
  IBidkeaPiecesRepository,
  PieceRow,
  PieceUpsert,
} from '../../api/smartrotom/bidkea/repositories/interfaces/pieces.repository.interface';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

class FakePieces implements IBidkeaPiecesRepository {
  rows = new Map<string, PieceRow>();
  writes = 0;
  private nextId = 1;

  async findActive() {
    return [...this.rows.values()].filter((r) => r.active);
  }
  async findBySlugs(slugs: string[]) {
    return [...this.rows.values()].filter((r) => slugs.includes(r.slug));
  }
  async findByIds(ids: number[]) {
    return [...this.rows.values()].filter((r) => ids.includes(r.id));
  }
  async findAll() {
    return [...this.rows.values()];
  }
  async upsertBySlug(piece: PieceUpsert) {
    this.writes += 1;
    const old = this.rows.get(piece.slug);
    this.rows.set(piece.slug, {
      ...piece,
      id: old?.id ?? this.nextId++,
      active: true,
    });
  }
  async deactivateMissing(slugs: string[]) {
    const gone = [...this.rows.values()].filter(
      (r) => r.active && !slugs.includes(r.slug),
    );
    gone.forEach((r) => this.rows.set(r.slug, { ...r, active: false }));
    return gone.map((r) => r.slug);
  }
}

const entry = (
  slug: string,
  over: Partial<CatalogueEntry> = {},
): CatalogueEntry => ({
  slug,
  name: slug.toUpperCase(),
  description: 'Una pieza',
  room: 'salon',
  price: 50,
  size: { w: 1, h: 2, d: 1 },
  skin: { id: `ws:/${slug}`, type: 'block' },
  code: `ART-${slug}`,
  order: 1,
  exportDir: slug,
  ...over,
});

const options: LoadOptions = { production: false, hasExport: () => true };
const file = (...pieces: CatalogueEntry[]): CatalogueFile => ({ pieces });

describe('loadCatalogue', () => {
  it('adds new pieces and reports them', async () => {
    const repo = new FakePieces();
    const report = await loadCatalogue(
      repo,
      file(entry('a'), entry('b')),
      options,
    );
    expect(report).toEqual({ added: ['a', 'b'], changed: [], deactivated: [] });
    expect(repo.rows.get('a')).toMatchObject({
      price: 50,
      w: 1,
      h: 2,
      skinType: 'block',
    });
  });

  it('a second run changes nothing and writes nothing', async () => {
    const repo = new FakePieces();
    const f = file(entry('a'), entry('b'));
    await loadCatalogue(repo, f, options);
    repo.writes = 0;

    const report = await loadCatalogue(repo, f, options);

    expect(report).toEqual({ added: [], changed: [], deactivated: [] });
    expect(repo.writes).toBe(0);
  });

  it('reports an edited piece as changed', async () => {
    const repo = new FakePieces();
    await loadCatalogue(repo, file(entry('a')), options);
    const report = await loadCatalogue(
      repo,
      file(entry('a', { price: 80 })),
      options,
    );
    expect(report.changed).toEqual(['a']);
    expect(repo.rows.get('a')?.price).toBe(80);
  });

  it('deactivates an entry removed from the file and never deletes it', async () => {
    const repo = new FakePieces();
    await loadCatalogue(repo, file(entry('a'), entry('b')), options);
    const report = await loadCatalogue(repo, file(entry('a')), options);
    expect(report.deactivated).toEqual(['b']);
    expect(repo.rows.get('b')?.active).toBe(false);
  });

  it('an invalid entry aborts everything and names itself', async () => {
    const repo = new FakePieces();
    const bad = entry('bad', { price: 0 });
    await expect(
      loadCatalogue(repo, file(entry('a'), bad), options),
    ).rejects.toThrow(/Piece #2 "bad": price/);
    expect(repo.writes).toBe(0);
    expect(repo.rows.size).toBe(0);
  });

  it.each([
    ['slug with uppercase', entry('Bad')],
    ['unknown room', entry('x', { room: 'cocina' as never })],
    ['size below 1', entry('x', { size: { w: 1, h: 0, d: 1 } })],
    ['empty skin id', entry('x', { skin: { id: '', type: 'block' } })],
    [
      'unknown skin type',
      entry('x', { skin: { id: 'ws:/x', type: 'wearable' as never } }),
    ],
    ['fractional price', entry('x', { price: 1.5 })],
  ])('rejects %s', async (_name, bad) => {
    await expect(
      loadCatalogue(new FakePieces(), file(bad), options),
    ).rejects.toThrow(CatalogueError);
  });

  it('rejects a repeated slug and a repeated code', async () => {
    await expect(
      loadCatalogue(
        new FakePieces(),
        file(entry('a'), entry('a', { code: 'ART-2' })),
        options,
      ),
    ).rejects.toThrow(/slug is repeated/);
    await expect(
      loadCatalogue(
        new FakePieces(),
        file(entry('a'), entry('b', { code: 'ART-a' })),
        options,
      ),
    ).rejects.toThrow(/code is repeated/);
  });

  it('rejects a piece whose export is missing', async () => {
    await expect(
      loadCatalogue(new FakePieces(), file(entry('a')), {
        ...options,
        hasExport: () => false,
      }),
    ).rejects.toThrow(/no OBJ export/);
  });

  it('refuses a placeholder skin id in production only', async () => {
    const placeholder = entry('a', {
      skin: { id: 'PLACEHOLDER:a', type: 'block' },
    });
    await expect(
      loadCatalogue(new FakePieces(), file(placeholder), {
        ...options,
        production: true,
      }),
    ).rejects.toThrow(/placeholder/);
    await expect(
      loadCatalogue(new FakePieces(), file(placeholder), options),
    ).resolves.toMatchObject({ added: ['a'] });
  });

  it('the shipped catalogue.json is valid', async () => {
    const shipped = JSON.parse(
      readFileSync(join(__dirname, 'catalogue.json'), 'utf8'),
    ) as CatalogueFile;
    await expect(
      loadCatalogue(new FakePieces(), shipped, options),
    ).resolves.toMatchObject({ added: ['piano'] });
  });
});

describe('ambientes in the catalogue file', () => {
  // A 2 x 1 x 2 sofa and a 1 x 1 x 1 lamp in a 4 x 3 room.
  const pieces = [
    entry('sofa', { size: { w: 2, h: 1, d: 2 } }),
    entry('lamp', { size: { w: 1, h: 1, d: 1 } }),
  ];
  const ambiente = (over: Partial<AmbienteEntry> = {}): AmbienteEntry => ({
    slug: 'salita',
    name: 'Salita',
    description: 'Un sofá y una lámpara',
    room: { w: 4, d: 3 },
    items: [
      { slug: 'sofa', at: [[0, 0]] },
      {
        slug: 'lamp',
        at: [
          [3, 0],
          [3, 2],
        ],
      },
    ],
    ...over,
  });
  const load = (...ambientes: AmbienteEntry[]) =>
    loadCatalogue(new FakePieces(), { pieces, ambientes }, options);

  it('accepts a valid ambiente and stores nothing for it', async () => {
    await expect(load(ambiente())).resolves.toMatchObject({
      added: ['sofa', 'lamp'],
    });
  });

  it('accepts a piece stacked on another one', async () => {
    await expect(
      load(
        ambiente({
          items: [
            { slug: 'sofa', at: [[0, 0]] },
            { slug: 'lamp', at: [[0, 0, 1]] },
          ],
        }),
      ),
    ).resolves.toBeDefined();
  });

  it.each([
    [
      'an unknown piece',
      { items: [{ slug: 'mesa', at: [[0, 0]] }] },
      /"salita": piece "mesa" is not in the catalogue/,
    ],
    [
      'a piece outside the room',
      { items: [{ slug: 'sofa', at: [[3, 0]] }] },
      /"salita": piece "sofa" at \[3, 0\] is outside the room/,
    ],
    [
      'two overlapping footprints',
      {
        items: [
          { slug: 'sofa', at: [[0, 0]] },
          { slug: 'lamp', at: [[1, 1]] },
        ],
      },
      /"salita": piece "lamp" at \[1, 1\] overlaps "sofa"/,
    ],
    [
      'a fractional room size',
      { room: { w: 4.5, d: 3 } },
      /"salita": room w and d must be integers/,
    ],
    [
      'a fractional position',
      { items: [{ slug: 'lamp', at: [[0.5, 0]] }] },
      /whole blocks/,
    ],
  ] as [string, Partial<AmbienteEntry>, RegExp][])(
    'rejects %s, naming the ambiente, before writing anything',
    async (_name, over, message) => {
      const repo = new FakePieces();
      await expect(
        loadCatalogue(repo, { pieces, ambientes: [ambiente(over)] }, options),
      ).rejects.toThrow(message);
      expect(repo.writes).toBe(0);
    },
  );

  it('allows one featured ambiente only', async () => {
    await expect(
      load(
        ambiente({ featured: true }),
        ambiente({ slug: 'otra', featured: true }),
      ),
    ).rejects.toThrow(/Ambiente #2 "otra": only one ambiente can be featured/);
  });
});
