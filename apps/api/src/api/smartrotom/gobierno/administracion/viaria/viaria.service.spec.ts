import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ViariaService } from './viaria.service';
import {
  CreateActivoDto,
  CreateViaDto,
  RevisionBodyDto,
} from './dto/viaria.dto';

const ACTOR = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const REV = new Date('2026-12-17T10:00:00.000Z');
const REV_ISO = REV.toISOString();

function via(overrides: Record<string, unknown> = {}) {
  return {
    id: 7,
    code: 'A-1',
    name: 'Autovía Norte',
    category: 'autovia',
    ownership: 'gobierno',
    requestedSpeed: 90,
    createdByUuid: ACTOR,
    createdAt: REV,
    updatedAt: REV,
    deletedAt: null,
    ...overrides,
  };
}

function build() {
  const repo = {
    listVias: jest.fn().mockResolvedValue([]),
    findVia: jest.fn().mockResolvedValue(via()),
    findViaByCode: jest.fn().mockResolvedValue(null),
    insertVia: jest.fn().mockResolvedValue(7),
    updateViaIfRevision: jest.fn().mockResolvedValue(true),
    withdrawViaIfRevision: jest.fn().mockResolvedValue(true),
    listActivos: jest.fn().mockResolvedValue([]),
    findActivo: jest.fn().mockResolvedValue(null),
    insertActivo: jest.fn().mockResolvedValue(3),
    updateActivoIfRevision: jest.fn().mockResolvedValue(true),
    withdrawActivoIfRevision: jest.fn().mockResolvedValue(true),
    signExists: jest.fn().mockResolvedValue(true),
  };
  const audit = { log: jest.fn().mockResolvedValue(undefined) };
  const people = {
    findUsernames: jest.fn().mockResolvedValue(new Map()),
  };
  const service = new ViariaService(repo as any, audit as any, people as any);
  return { service, repo, audit };
}

async function errorOf(p: Promise<unknown>): Promise<any> {
  try {
    await p;
  } catch (e) {
    return e;
  }
  throw new Error('expected a rejection');
}

describe('CreateViaDto — field limits', () => {
  const base = {
    code: 'A-1',
    name: 'Autovía Norte',
    category: 'autopista',
    ownership: 'gobierno',
  };

  it('accepts the limits of Roads (code 10, name 32, speed 5 and 130)', async () => {
    for (const extra of [
      { code: 'ABCDEFGHIJ', requestedSpeed: 5 },
      { name: 'x'.repeat(32), requestedSpeed: 130 },
      { requestedSpeed: null },
    ]) {
      const dto = plainToInstance(CreateViaDto, { ...base, ...extra });
      expect(await validate(dto)).toEqual([]);
    }
  });

  it('refuses code 11 chars, name 33 chars, speed 4 or 131, bad category', async () => {
    const cases: Record<string, unknown>[] = [
      { code: 'ABCDEFGHIJK' },
      { code: 'A B' },
      { name: 'x'.repeat(33) },
      { name: '' },
      { requestedSpeed: 4 },
      { requestedSpeed: 131 },
      { category: 'calle' },
      { ownership: 'estado' },
    ];
    for (const extra of cases) {
      const dto = plainToInstance(CreateViaDto, { ...base, ...extra });
      expect((await validate(dto)).length).toBeGreaterThan(0);
    }
  });
});

describe('CreateActivoDto — position and state', () => {
  const base = {
    type: 'gantry',
    segmentKey: 'seg-1',
    positionPercent: 40,
    direction: 'ab',
  };

  it('accepts 0 and 100 percent, refuses 101 and unknown kinds', async () => {
    expect(
      await validate(
        plainToInstance(CreateActivoDto, { ...base, positionPercent: 0 }),
      ),
    ).toEqual([]);
    expect(
      await validate(
        plainToInstance(CreateActivoDto, { ...base, positionPercent: 100 }),
      ),
    ).toEqual([]);
    expect(
      (
        await validate(
          plainToInstance(CreateActivoDto, { ...base, positionPercent: 101 }),
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(
      (
        await validate(
          plainToInstance(CreateActivoDto, { ...base, type: 'farola-x' }),
        )
      ).length,
    ).toBeGreaterThan(0);
  });

  it('refuses a state outside operativo|danado|ausente|retirado', async () => {
    expect(
      (
        await validate(
          plainToInstance(CreateActivoDto, { ...base, state: 'roto' }),
        )
      ).length,
    ).toBeGreaterThan(0);
  });
});

describe('ViariaService — roads', () => {
  it('creates a road with the code normalised and writes an audit row with the after state', async () => {
    const { service, repo, audit } = build();
    await service.createVia(
      {
        code: ' a-1 ',
        name: ' Autovía Norte ',
        category: 'autopista',
        ownership: 'gobierno',
      } as any,
      ACTOR,
    );
    expect(repo.insertVia).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'A-1',
        name: 'Autovía Norte',
        requestedSpeed: null,
      }),
      ACTOR,
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUuid: ACTOR,
        action: 'via.crear',
        dep: 'viaria',
        metadata: expect.objectContaining({ before: null }),
      }),
    );
  });

  it('refuses a code already in use, withdrawn rows included, with VIA_CODE_TAKEN', async () => {
    const { service, repo } = build();
    repo.findViaByCode.mockResolvedValue(via({ deletedAt: REV }));
    const err = await errorOf(
      service.createVia(
        {
          code: 'A-1',
          name: 'x',
          category: 'rural',
          ownership: 'municipio',
        } as any,
        ACTOR,
      ),
    );
    expect(err.getStatus()).toBe(409);
    expect(err.getResponse()).toEqual(
      expect.objectContaining({ errorCode: 'VIA_CODE_TAKEN' }),
    );
    expect(repo.insertVia).not.toHaveBeenCalled();
  });

  it('refuses a stale revision with 409 REVISION_CONFLICT and writes nothing', async () => {
    const { service, repo, audit } = build();
    const err = await errorOf(
      service.updateVia(
        7,
        { expectedRevision: '2026-12-16T09:00:00.000Z', name: 'Otro' } as any,
        ACTOR,
      ),
    );
    expect(err.getStatus()).toBe(409);
    expect(err.getResponse()).toEqual(
      expect.objectContaining({ errorCode: 'REVISION_CONFLICT' }),
    );
    expect(repo.updateViaIfRevision).not.toHaveBeenCalled();
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('a write that loses the race (0 rows changed) is also a 409', async () => {
    const { service, repo, audit } = build();
    repo.updateViaIfRevision.mockResolvedValue(false);
    const err = await errorOf(
      service.updateVia(
        7,
        { expectedRevision: REV_ISO, name: 'Otro' } as any,
        ACTOR,
      ),
    );
    expect(err.getStatus()).toBe(409);
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('edits with the revision read, conditional on it, and audits before and after', async () => {
    const { service, repo, audit } = build();
    await service.updateVia(
      7,
      { expectedRevision: REV_ISO, requestedSpeed: 110 } as any,
      ACTOR,
    );
    expect(repo.updateViaIfRevision).toHaveBeenCalledWith(
      7,
      REV,
      { requestedSpeed: 110 },
      expect.any(Date),
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'via.editar',
        metadata: {
          before: expect.objectContaining({ requestedSpeed: 90 }),
          after: expect.objectContaining({ requestedSpeed: 110 }),
        },
      }),
    );
  });

  it('refuses renaming a road onto another road code', async () => {
    const { service, repo } = build();
    repo.findViaByCode.mockResolvedValue(via({ id: 9, code: 'B-2' }));
    const err = await errorOf(
      service.updateVia(
        7,
        { expectedRevision: REV_ISO, code: 'b-2' } as any,
        ACTOR,
      ),
    );
    expect(err.getStatus()).toBe(409);
    expect(repo.updateViaIfRevision).not.toHaveBeenCalled();
  });

  it('withdraws logically: sets deleted_at under the revision and audits it', async () => {
    const { service, repo, audit } = build();
    const dto: RevisionBodyDto = Object.assign(new RevisionBodyDto(), {
      expectedRevision: REV_ISO,
    });
    await expect(service.withdrawVia(7, dto, ACTOR)).resolves.toEqual({
      success: true,
    });
    expect(repo.withdrawViaIfRevision).toHaveBeenCalledWith(
      7,
      REV,
      expect.any(Date),
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'via.retirar',
        metadata: expect.objectContaining({
          after: expect.objectContaining({ withdrawn: true }),
        }),
      }),
    );
  });

  it('a missing or withdrawn road is 404 NOT_FOUND', async () => {
    const { service, repo } = build();
    repo.findVia.mockResolvedValue(null);
    const err = await errorOf(service.getVia(99));
    expect(err.getStatus()).toBe(404);
  });
});

describe('ViariaService — inventory assets', () => {
  const activo = {
    id: 3,
    type: 'gantry',
    segmentKey: 'seg-1',
    positionPercent: 40,
    direction: 'ab',
    state: 'operativo',
    signId: null,
    createdByUuid: ACTOR,
    createdAt: REV,
    updatedAt: REV,
    deletedAt: null,
  };

  it('creates an asset as operativo by default and refuses a sign that does not exist', async () => {
    const { service, repo, audit } = build();
    repo.findActivo.mockResolvedValue({ ...activo, state: 'operativo' });
    await service.createActivo(
      {
        type: 'gantry',
        segmentKey: 'seg-1',
        positionPercent: 40,
        direction: 'ab',
      } as any,
      ACTOR,
    );
    expect(repo.insertActivo).toHaveBeenCalledWith(
      expect.objectContaining({ state: 'operativo', signId: null }),
      ACTOR,
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'activo.crear' }),
    );

    repo.signExists.mockResolvedValue(false);
    const err = await errorOf(
      service.createActivo(
        {
          type: 'gantry',
          segmentKey: 'seg-1',
          positionPercent: 0,
          direction: 'ba',
          signId: 555,
        } as any,
        ACTOR,
      ),
    );
    expect(err.getStatus()).toBe(404);
  });

  it('stale revision on an asset is 409 and nothing is written', async () => {
    const { service, repo, audit } = build();
    repo.findActivo.mockResolvedValue(activo);
    const err = await errorOf(
      service.updateActivo(
        3,
        {
          expectedRevision: '2026-01-01T00:00:00.000Z',
          state: 'danado',
        } as any,
        ACTOR,
      ),
    );
    expect(err.getStatus()).toBe(409);
    expect(repo.updateActivoIfRevision).not.toHaveBeenCalled();
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('marks an asset damaged under the revision and audits the state change', async () => {
    const { service, repo, audit } = build();
    repo.findActivo.mockResolvedValue(activo);
    await service.updateActivo(
      3,
      { expectedRevision: REV_ISO, state: 'danado' } as any,
      ACTOR,
    );
    expect(repo.updateActivoIfRevision).toHaveBeenCalledWith(
      3,
      REV,
      { state: 'danado' },
      expect.any(Date),
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'activo.editar',
        metadata: {
          before: expect.objectContaining({ state: 'operativo' }),
          after: expect.objectContaining({ state: 'danado' }),
        },
      }),
    );
  });

  it('withdraws an asset logically and audits it', async () => {
    const { service, repo, audit } = build();
    repo.findActivo.mockResolvedValue(activo);
    const dto = Object.assign(new RevisionBodyDto(), {
      expectedRevision: REV_ISO,
    });
    await service.withdrawActivo(3, dto, ACTOR);
    expect(repo.withdrawActivoIfRevision).toHaveBeenCalledWith(
      3,
      REV,
      expect.any(Date),
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'activo.retirar' }),
    );
  });
});
