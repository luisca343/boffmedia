import {
  AmbienteEntry,
  CatalogueEntry,
  CatalogueError,
  CatalogueFile,
  LoadOptions,
  exportComplete,
  loadCatalogue,
} from './seed-bidkea';
import type {
  IBidkeaPiecesRepository,
  PieceRow,
  PieceUpsert,
} from '../../api/smartrotom/bidkea/repositories/interfaces/pieces.repository.interface';
import type {
  EditionRow,
  EditionUpsert,
  IBidkeaEditionsRepository,
} from '../../api/smartrotom/bidkea/repositories/interfaces/editions.repository.interface';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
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

class FakeEditions implements IBidkeaEditionsRepository {
  rows = new Map<number, EditionRow>();
  writes = 0;
  listForCatalogue = async () => [];
  findByPieceIds = async (ids: number[]) =>
    [...this.rows.values()].filter((r) => ids.includes(r.pieceId));
  findAll = async () => [...this.rows.values()];
  async upsertByPiece(e: EditionUpsert) {
    this.writes += 1;
    this.rows.set(e.pieceId, {
      ...e,
      id: this.rows.get(e.pieceId)?.id ?? e.pieceId,
    });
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
    expect(report).toEqual({
      added: ['a', 'b'],
      changed: [],
      deactivated: [],
      editions: [],
    });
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

    expect(report).toEqual({
      added: [],
      changed: [],
      deactivated: [],
      editions: [],
    });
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
    ).rejects.toThrow(/incomplete export under bidkea-src\/a/);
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
      loadCatalogue(new FakePieces(), shipped, options, new FakeEditions()),
    ).resolves.toMatchObject({
      added: ['piano', 'piano-edicion'],
      editions: ['piano-edicion'],
    });
  });

  it('the shipped placeholder edition is refused in production', async () => {
    const shipped = JSON.parse(
      readFileSync(join(__dirname, 'catalogue.json'), 'utf8'),
    ) as CatalogueFile;
    const onlyEdition = { pieces: shipped.pieces.filter((p) => p.edition) };
    await expect(
      loadCatalogue(
        new FakePieces(),
        onlyEdition,
        { ...options, production: true },
        new FakeEditions(),
      ),
    ).rejects.toThrow(/placeholder/);
  });
});

describe('edition blocks in the catalogue file', () => {
  const run = {
    serie: 'Edición de invierno',
    tirada: 40,
    startsAt: '2026-12-19T18:00:00+01:00',
    endsAt: '2027-01-06T23:59:00+01:00',
  };

  it('writes the run by piece, with the dates as instants, once', async () => {
    const pieces = new FakePieces();
    const editions = new FakeEditions();
    const f = file(entry('a'), entry('lapras', { edition: run }));

    const first = await loadCatalogue(pieces, f, options, editions);
    expect(first.editions).toEqual(['lapras']);
    const stored = [...editions.rows.values()][0];
    expect(stored).toMatchObject({
      pieceId: pieces.rows.get('lapras')!.id,
      serie: 'Edición de invierno',
      tirada: 40,
    });
    expect(stored.startsAt.toISOString()).toBe('2026-12-19T17:00:00.000Z');

    const second = await loadCatalogue(pieces, f, options, editions);
    expect(second.editions).toEqual([]);
    expect(editions.writes).toBe(1);
  });

  it('lets a run grow and refuses one that shrinks, writing nothing', async () => {
    const pieces = new FakePieces();
    const editions = new FakeEditions();
    await loadCatalogue(
      pieces,
      file(entry('lapras', { edition: run })),
      options,
      editions,
    );

    const grown = await loadCatalogue(
      pieces,
      file(entry('lapras', { edition: { ...run, tirada: 50 } })),
      options,
      editions,
    );
    expect(grown.editions).toEqual(['lapras']);

    const writes = pieces.writes;
    await expect(
      loadCatalogue(
        pieces,
        file(entry('lapras', { edition: { ...run, tirada: 30 }, price: 99 })),
        options,
        editions,
      ),
    ).rejects.toThrow(/"lapras".*never shrinks/);
    expect(pieces.writes).toBe(writes);
    expect([...editions.rows.values()][0].tirada).toBe(50);
  });

  it.each([
    [{ serie: '' }, /serie/],
    [{ tirada: 0 }, /tirada/],
    [{ tirada: 2.5 }, /tirada/],
    [{ startsAt: '2026-12-19T18:00:00' }, /offset/],
    [{ endsAt: 'mañana' }, /offset/],
    [
      {
        startsAt: '2027-01-06T23:59:00+01:00',
        endsAt: '2026-12-19T18:00:00+01:00',
      },
      /before/,
    ],
  ])('refuses a bad edition block %o naming the piece', async (bad, why) => {
    await expect(
      loadCatalogue(
        new FakePieces(),
        file(entry('lapras', { edition: { ...run, ...bad } })),
        options,
        new FakeEditions(),
      ),
    ).rejects.toThrow(new RegExp(`"lapras".*${why.source}`));
  });

  it('needs the editions repository when the file has a run', async () => {
    await expect(
      loadCatalogue(
        new FakePieces(),
        file(entry('lapras', { edition: run })),
        options,
      ),
    ).rejects.toThrow(/editions repository/);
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

describe('exportComplete (RF-41: what the asset build reads)', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'bidkea-export-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const write = (name: string, text: string) =>
    writeFileSync(join(dir, name), text);

  it('accepts the .obj, the .mtl it names and the .png that .mtl names', () => {
    write('piano.obj', 'mtllib skin.mtl\nv 0 0 0\n');
    write('skin.mtl', 'newmtl basetexture\nmap_Kd palette.png\n');
    write('palette.png', 'png');
    expect(exportComplete(dir)).toBe(true);
  });

  it('falls back to the .obj name for the .mtl', () => {
    write('piano.obj', 'v 0 0 0\n');
    write('piano.mtl', 'map_Kd piano.png\n');
    write('piano.png', 'png');
    expect(exportComplete(dir)).toBe(true);
  });

  it.each([
    ['no .obj', () => write('piano.mtl', 'map_Kd piano.png\n')],
    ['no .mtl', () => write('piano.obj', 'mtllib piano.mtl\n')],
    [
      'no .png',
      () => {
        write('piano.obj', 'mtllib piano.mtl\n');
        write('piano.mtl', 'map_Kd piano.png\n');
      },
    ],
    [
      'an .mtl naming no texture',
      () => {
        write('piano.obj', 'mtllib piano.mtl\n');
        write('piano.mtl', 'newmtl a\n');
      },
    ],
  ])('refuses an export with %s', (_case, setup) => {
    setup();
    expect(exportComplete(dir)).toBe(false);
  });

  it('refuses a folder that does not exist', () => {
    expect(exportComplete(join(dir, 'missing'))).toBe(false);
  });
});
