import { NormativaService } from './normativa.service';

const ALCALDE = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';

const row = (over: Record<string, unknown> = {}) => ({
  id: 1,
  titleNumber: 4,
  titleName: 'De las multas',
  number: '4.1',
  name: 'Plazo de pago',
  text: 'Toda multa se paga en un plazo de siete días.',
  sanction: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...over,
});

function build(rows: any[] = [row()]) {
  const repo = {
    list: jest.fn(async () => rows),
    findById: jest.fn(
      async (id: number) => rows.find((r) => r.id === id) ?? null,
    ),
    findByNumber: jest.fn(
      async (n: string) => rows.find((r) => r.number === n) ?? null,
    ),
    findTitleName: jest.fn(
      async (t: number) =>
        rows.find((r) => r.titleNumber === t)?.titleName ?? null,
    ),
    create: jest.fn(async (d: any) => row({ ...d, id: 99 })),
    update: jest.fn(async (id: number, d: any) =>
      row({ ...rows.find((r) => r.id === id), ...d }),
    ),
  };
  const audit = { log: jest.fn() };
  const service = new NormativaService(repo as any, audit as any);
  return { service, repo, audit };
}

const dto = (over: Record<string, unknown> = {}) =>
  ({
    titleNumber: 4,
    number: '4.9',
    name: 'Nuevo artículo',
    text: 'Un texto de al menos veinte caracteres.',
    ...over,
  }) as any;

describe('NormativaService.list (RF-56)', () => {
  it('groups by title, orders articles numerically and counts them', async () => {
    const { service } = build([
      row({ id: 1, titleNumber: 2, titleName: 'B', number: '2.10' }),
      row({ id: 2, titleNumber: 1, titleName: 'A', number: '1.1' }),
      row({ id: 3, titleNumber: 2, titleName: 'B', number: '2.9' }),
    ]);
    const out = await service.list();
    expect(out.articleCount).toBe(3);
    expect(out.titles.map((t) => t.number)).toEqual([1, 2]);
    expect(out.titles[1].articles.map((a) => a.number)).toEqual([
      '2.9',
      '2.10',
    ]);
  });
});

describe('NormativaService.create (RF-57)', () => {
  it('adds an article to an existing title and audits it', async () => {
    const { service, repo, audit } = build();
    const a = await service.create(dto(), ALCALDE);
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ titleName: 'De las multas', number: '4.9' }),
    );
    expect(a.number).toBe('4.9');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ actorUuid: ALCALDE, action: 'create' }),
    );
  });

  it('refuses a duplicate number with a 409', async () => {
    const { service, repo } = build();
    await expect(
      service.create(dto({ number: '4.1' }), ALCALDE),
    ).rejects.toMatchObject({ status: 409 });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('turns a racing duplicate (UNIQUE index) into a 409 too', async () => {
    const { service, repo } = build();
    repo.create.mockRejectedValueOnce({ code: 'ER_DUP_ENTRY' });
    await expect(service.create(dto(), ALCALDE)).rejects.toMatchObject({
      status: 409,
    });
  });

  it('a new title needs its name', async () => {
    const { service } = build();
    await expect(
      service.create(dto({ titleNumber: 9 }), ALCALDE),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('a new title takes the name given', async () => {
    const { service, repo } = build();
    await service.create(
      dto({ titleNumber: 9, titleName: 'De los mercados' }),
      ALCALDE,
    );
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ titleNumber: 9, titleName: 'De los mercados' }),
    );
  });

  it('an existing title cannot be renamed through an article', async () => {
    const { service, repo } = build();
    await expect(
      service.create(dto({ titleName: 'Otro nombre' }), ALCALDE),
    ).rejects.toMatchObject({ status: 400 });
    expect(repo.create).not.toHaveBeenCalled();
  });
});

describe('NormativaService.update (RF-57)', () => {
  it('edits name, text and sanction, never the number, and audits it', async () => {
    const { service, repo, audit } = build();
    const a = await service.update(
      1,
      { name: 'Otro nombre', sanction: ' ' },
      ALCALDE,
    );
    expect(repo.update).toHaveBeenCalledWith(1, {
      name: 'Otro nombre',
      text: undefined,
      sanction: null,
    });
    expect(a.number).toBe('4.1');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'update' }),
    );
  });

  it('a missing article is a 404', async () => {
    const { service } = build();
    await expect(
      service.update(7, { name: 'Otro' }, ALCALDE),
    ).rejects.toMatchObject({
      status: 404,
    });
  });
});
