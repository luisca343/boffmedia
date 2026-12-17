import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { IncidenciasService } from './incidencias.service';
import {
  CreateIncidenciaDto,
  CreateObraDto,
  TransitionIncidenciaDto,
  TransitionObraDto,
} from './dto/incidencias.dto';

const ACTOR = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const REV = new Date('2026-12-17T10:00:00.000Z');
const REV_ISO = REV.toISOString();

function incidencia(overrides: Record<string, unknown> = {}) {
  return {
    id: 5,
    title: 'Bache',
    priority: 'normal',
    segmentKey: 'seg-1',
    assetId: 3,
    anomaly: 'danado',
    description: 'Hundimiento',
    evidenceText: null,
    evidenceUrl: null,
    cutConfirmed: false,
    state: 'pendiente',
    openKey: '3:danado',
    createdByUuid: ACTOR,
    createdAt: REV,
    updatedAt: REV,
    ...overrides,
  };
}

function obra(overrides: Record<string, unknown> = {}) {
  return {
    id: 9,
    action: 'Firme',
    segmentKey: 'seg-1',
    origin: 'manual',
    incidentId: null,
    plannedStart: new Date('2027-01-10T00:00:00.000Z'),
    plannedEnd: new Date('2027-01-12T00:00:00.000Z'),
    reason: 'Firme',
    closesRoad: false,
    closureDirection: null,
    state: 'programada',
    openIssueKey: null,
    createdByUuid: ACTOR,
    createdAt: REV,
    updatedAt: REV,
    ...overrides,
  };
}

function build() {
  const incidencias = {
    listIncidencias: jest.fn().mockResolvedValue([]),
    findIncidencia: jest.fn().mockResolvedValue(incidencia()),
    findOpenIncidenciaByKey: jest.fn().mockResolvedValue(null),
    insertIncidencia: jest.fn().mockResolvedValue(5),
    updateIncidenciaIfRevision: jest.fn().mockResolvedValue(true),
    countActiveObrasOfIncidencia: jest.fn().mockResolvedValue(0),
    listObras: jest.fn().mockResolvedValue([]),
    findObra: jest.fn().mockResolvedValue(obra()),
    findActiveObraByIssueKey: jest.fn().mockResolvedValue(null),
    listObraHistorial: jest.fn().mockResolvedValue([]),
    insertObraWithHistory: jest.fn().mockResolvedValue(9),
    transitionObraIfRevision: jest.fn().mockResolvedValue(true),
  };
  const viaria = { findActivo: jest.fn().mockResolvedValue({ id: 3 }) };
  const audit = { log: jest.fn().mockResolvedValue(undefined) };
  const people = { findUsernames: jest.fn().mockResolvedValue(new Map()) };
  const service = new IncidenciasService(
    incidencias as any,
    viaria as any,
    audit as any,
    people as any,
  );
  return { service, incidencias, viaria, audit };
}

async function errorOf(p: Promise<unknown>): Promise<any> {
  try {
    await p;
  } catch (e) {
    return e;
  }
  throw new Error('expected a rejection');
}

function codeOf(e: any): string {
  return e.getResponse().errorCode;
}

describe('CreateIncidenciaDto — validation', () => {
  const base = {
    title: 'Bache',
    segmentKey: 'seg-1',
    description: 'Hundimiento',
  };

  it('refuses a non-http evidence link and a title over 120 characters', async () => {
    expect(
      (
        await validate(
          plainToInstance(CreateIncidenciaDto, {
            ...base,
            evidenceUrl: 'javascript:alert(1)',
          }),
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(
      (
        await validate(
          plainToInstance(CreateIncidenciaDto, {
            ...base,
            title: 'x'.repeat(121),
          }),
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(
      await validate(
        plainToInstance(CreateIncidenciaDto, {
          ...base,
          evidenceUrl: 'https://ejemplo.es/foto.jpg',
        }),
      ),
    ).toEqual([]);
  });
});

describe('CreateObraDto — validation', () => {
  it('accepts a planned interval and refuses an unknown origin', async () => {
    const base = {
      action: 'Firme',
      segmentKey: 'seg-1',
      origin: 'manual',
      plannedStart: '2027-01-10T00:00:00.000Z',
      plannedEnd: '2027-01-12T00:00:00.000Z',
      reason: 'Firme',
    };
    expect(await validate(plainToInstance(CreateObraDto, base))).toEqual([]);
    expect(
      (
        await validate(
          plainToInstance(CreateObraDto, { ...base, origin: 'otro' }),
        )
      ).length,
    ).toBeGreaterThan(0);
  });
});

describe('IncidenciasService — dedupe of anomalies', () => {
  it('a second open report on the same asset anomaly is refused with INCIDENT_ALREADY_OPEN', async () => {
    const { service, incidencias } = build();
    incidencias.findOpenIncidenciaByKey.mockResolvedValue(
      incidencia({ id: 5 }),
    );
    const err = await errorOf(
      service.createIncidencia(
        {
          title: 'Otro',
          segmentKey: 'seg-1',
          assetId: 3,
          anomaly: 'danado',
          description: 'x',
        } as any,
        ACTOR,
      ),
    );
    expect(err.getStatus()).toBe(409);
    expect(codeOf(err)).toBe('INCIDENT_ALREADY_OPEN');
    expect(incidencias.insertIncidencia).not.toHaveBeenCalled();
  });

  it('a race that hits the unique key is also refused, not stored twice', async () => {
    const { service, incidencias } = build();
    incidencias.insertIncidencia.mockRejectedValue(
      Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }),
    );
    incidencias.findOpenIncidenciaByKey
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(incidencia({ id: 5 }));
    const err = await errorOf(
      service.createIncidencia(
        {
          title: 'Otro',
          segmentKey: 'seg-1',
          assetId: 3,
          anomaly: 'danado',
          description: 'x',
        } as any,
        ACTOR,
      ),
    );
    expect(codeOf(err)).toBe('INCIDENT_ALREADY_OPEN');
  });

  it('an anomaly without an asset is refused', async () => {
    const { service } = build();
    const err = await errorOf(
      service.createIncidencia(
        {
          title: 'x',
          segmentKey: 'seg-1',
          anomaly: 'ausente',
          description: 'x',
        } as any,
        ACTOR,
      ),
    );
    expect(err.getStatus()).toBe(400);
  });

  it('a new report is created open with its dedupe key and audited', async () => {
    const { service, incidencias, audit } = build();
    await service.createIncidencia(
      {
        title: 'Bache',
        segmentKey: 'seg-1',
        assetId: 3,
        anomaly: 'danado',
        description: 'x',
      } as any,
      ACTOR,
    );
    expect(incidencias.insertIncidencia).toHaveBeenCalledWith(
      expect.objectContaining({ openKey: '3:danado', priority: 'normal' }),
      ACTOR,
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'incidencia.crear' }),
    );
  });
});

describe('IncidenciasService — incident transitions', () => {
  const dto = (action: string, expectedRevision = REV_ISO) =>
    ({ action, expectedRevision }) as TransitionIncidenciaDto;

  it('pendiente -> en_revision (revisar) keeps its dedupe key', async () => {
    const { service, incidencias, audit } = build();
    await service.transitionIncidencia(5, dto('revisar'), ACTOR);
    expect(incidencias.updateIncidenciaIfRevision).toHaveBeenCalledWith(
      5,
      REV,
      { state: 'en_revision', openKey: '3:danado' },
      expect.any(Date),
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'incidencia.revisar',
        metadata: {
          before: { state: 'pendiente' },
          after: { state: 'en_revision' },
        },
      }),
    );
  });

  it('resolving clears the dedupe key so the anomaly can be reported again', async () => {
    const { service, incidencias } = build();
    incidencias.findIncidencia.mockResolvedValue(
      incidencia({ state: 'en_revision' }),
    );
    await service.transitionIncidencia(5, dto('resolver'), ACTOR);
    expect(incidencias.updateIncidenciaIfRevision).toHaveBeenCalledWith(
      5,
      REV,
      { state: 'resuelta', openKey: null },
      expect.any(Date),
    );
  });

  it('resolving is refused while a linked work is programada, en curso or en pausa', async () => {
    const { service, incidencias } = build();
    incidencias.countActiveObrasOfIncidencia.mockResolvedValue(1);
    const err = await errorOf(
      service.transitionIncidencia(5, dto('resolver'), ACTOR),
    );
    expect(err.getStatus()).toBe(409);
    expect(codeOf(err)).toBe('ISSUE_HAS_ACTIVE_WORK');
    expect(incidencias.updateIncidenciaIfRevision).not.toHaveBeenCalled();
  });

  it('illegal moves are refused: revisar from resuelta, reabrir from pendiente', async () => {
    const { service, incidencias } = build();
    incidencias.findIncidencia.mockResolvedValue(
      incidencia({ state: 'resuelta', openKey: null }),
    );
    expect(
      codeOf(
        await errorOf(service.transitionIncidencia(5, dto('revisar'), ACTOR)),
      ),
    ).toBe('INVALID_TRANSITION');
    incidencias.findIncidencia.mockResolvedValue(
      incidencia({ state: 'pendiente' }),
    );
    expect(
      codeOf(
        await errorOf(service.transitionIncidencia(5, dto('reabrir'), ACTOR)),
      ),
    ).toBe('INVALID_TRANSITION');
    expect(incidencias.updateIncidenciaIfRevision).not.toHaveBeenCalled();
  });

  it('reopening takes the dedupe key again, refused if another open report holds it', async () => {
    const { service, incidencias } = build();
    incidencias.findIncidencia.mockResolvedValue(
      incidencia({ state: 'resuelta', openKey: null }),
    );
    incidencias.findOpenIncidenciaByKey.mockResolvedValue(
      incidencia({ id: 77 }),
    );
    const err = await errorOf(
      service.transitionIncidencia(5, dto('reabrir'), ACTOR),
    );
    expect(codeOf(err)).toBe('INCIDENT_ALREADY_OPEN');
  });

  it('a stale revision is 409 and nothing is written', async () => {
    const { service, incidencias, audit } = build();
    const err = await errorOf(
      service.transitionIncidencia(
        5,
        dto('revisar', '2026-01-01T00:00:00.000Z'),
        ACTOR,
      ),
    );
    expect(codeOf(err)).toBe('REVISION_CONFLICT');
    expect(incidencias.updateIncidenciaIfRevision).not.toHaveBeenCalled();
    expect(audit.log).not.toHaveBeenCalled();
  });
});

describe('IncidenciasService — works', () => {
  const base = {
    action: 'Firme',
    segmentKey: 'seg-1',
    origin: 'manual',
    plannedStart: '2027-01-10T00:00:00.000Z',
    plannedEnd: '2027-01-12T00:00:00.000Z',
    reason: 'Firme',
  };

  it('refuses an interval that does not start before it ends (equal dates included)', async () => {
    const { service } = build();
    const same = await errorOf(
      service.createObra(
        { ...base, plannedEnd: base.plannedStart } as any,
        ACTOR,
      ),
    );
    expect(same.getStatus()).toBe(400);
    const reversed = await errorOf(
      service.createObra(
        {
          ...base,
          plannedStart: base.plannedEnd,
          plannedEnd: base.plannedStart,
        } as any,
        ACTOR,
      ),
    );
    expect(reversed.getStatus()).toBe(400);
  });

  it('a closure needs a direction', async () => {
    const { service } = build();
    const err = await errorOf(
      service.createObra({ ...base, closesRoad: true } as any, ACTOR),
    );
    expect(err.getStatus()).toBe(400);
  });

  it('an issue-origin work needs an incident on the same segment', async () => {
    const { service, incidencias } = build();
    const missing = await errorOf(
      service.createObra({ ...base, origin: 'issue' } as any, ACTOR),
    );
    expect(missing.getStatus()).toBe(400);

    incidencias.findIncidencia.mockResolvedValue(null);
    const notFound = await errorOf(
      service.createObra(
        { ...base, origin: 'issue', incidentId: 5 } as any,
        ACTOR,
      ),
    );
    expect(notFound.getStatus()).toBe(404);

    incidencias.findIncidencia.mockResolvedValue(
      incidencia({ segmentKey: 'seg-otro' }),
    );
    const otherSegment = await errorOf(
      service.createObra(
        { ...base, origin: 'issue', incidentId: 5 } as any,
        ACTOR,
      ),
    );
    expect(otherSegment.getStatus()).toBe(400);
  });

  it('a second non-terminal work for the same issue is refused with WORK_ALREADY_ACTIVE', async () => {
    const { service, incidencias } = build();
    incidencias.findIncidencia.mockResolvedValue(incidencia());
    incidencias.findActiveObraByIssueKey.mockResolvedValue(
      obra({ id: 4, openIssueKey: 'issue:5' }),
    );
    const err = await errorOf(
      service.createObra(
        { ...base, origin: 'issue', incidentId: 5 } as any,
        ACTOR,
      ),
    );
    expect(codeOf(err)).toBe('WORK_ALREADY_ACTIVE');
    expect(incidencias.insertObraWithHistory).not.toHaveBeenCalled();
  });

  it('a manual work with an incident is refused; an issue work gets its key', async () => {
    const { service, incidencias } = build();
    const err = await errorOf(
      service.createObra({ ...base, incidentId: 5 } as any, ACTOR),
    );
    expect(err.getStatus()).toBe(400);

    incidencias.findIncidencia.mockResolvedValue(incidencia());
    await service.createObra(
      { ...base, origin: 'issue', incidentId: 5 } as any,
      ACTOR,
    );
    expect(incidencias.insertObraWithHistory).toHaveBeenCalledWith(
      expect.objectContaining({ openIssueKey: 'issue:5', incidentId: 5 }),
      ACTOR,
    );
  });

  const tr = (action: string, reason?: string) =>
    ({ action, expectedRevision: REV_ISO, reason }) as TransitionObraDto;

  it('legal moves: iniciar, pausar, reanudar, finalizar', async () => {
    const { service, incidencias } = build();
    incidencias.findObra.mockResolvedValue(obra({ state: 'programada' }));
    await service.transitionObra(9, tr('iniciar'), ACTOR);
    incidencias.findObra.mockResolvedValue(obra({ state: 'en_curso' }));
    await service.transitionObra(9, tr('pausar'), ACTOR);
    incidencias.findObra.mockResolvedValue(obra({ state: 'en_pausa' }));
    await service.transitionObra(9, tr('reanudar'), ACTOR);
    incidencias.findObra.mockResolvedValue(obra({ state: 'en_curso' }));
    await service.transitionObra(9, tr('finalizar'), ACTOR);
    const moves = incidencias.transitionObraIfRevision.mock.calls.map((c) => [
      c[2].from,
      c[2].to,
    ]);
    expect(moves).toEqual([
      ['programada', 'en_curso'],
      ['en_curso', 'en_pausa'],
      ['en_pausa', 'en_curso'],
      ['en_curso', 'finalizada'],
    ]);
  });

  it('cancelar is legal from programada or en pausa only, and needs a reason', async () => {
    const { service, incidencias } = build();
    incidencias.findObra.mockResolvedValue(obra({ state: 'en_curso' }));
    expect(
      codeOf(
        await errorOf(service.transitionObra(9, tr('cancelar', 'x'), ACTOR)),
      ),
    ).toBe('INVALID_TRANSITION');
    incidencias.findObra.mockResolvedValue(obra({ state: 'en_pausa' }));
    expect(
      (
        await errorOf(service.transitionObra(9, tr('cancelar'), ACTOR))
      ).getStatus(),
    ).toBe(400);
    await service.transitionObra(9, tr('cancelar', 'Cambio de plan'), ACTOR);
    expect(incidencias.transitionObraIfRevision).toHaveBeenCalledTimes(1);
  });

  it('pausar from programada and finalizar from programada are refused', async () => {
    const { service, incidencias } = build();
    incidencias.findObra.mockResolvedValue(obra({ state: 'programada' }));
    expect(
      codeOf(await errorOf(service.transitionObra(9, tr('pausar'), ACTOR))),
    ).toBe('INVALID_TRANSITION');
    expect(
      codeOf(await errorOf(service.transitionObra(9, tr('finalizar'), ACTOR))),
    ).toBe('INVALID_TRANSITION');
    expect(incidencias.transitionObraIfRevision).not.toHaveBeenCalled();
  });

  it('a terminal move releases the issue key; a pause keeps it', async () => {
    const { service, incidencias } = build();
    incidencias.findObra.mockResolvedValue(
      obra({ state: 'en_curso', openIssueKey: 'issue:5' }),
    );
    await service.transitionObra(9, tr('pausar'), ACTOR);
    expect(
      incidencias.transitionObraIfRevision.mock.calls[0][2].openIssueKey,
    ).toBe('issue:5');

    incidencias.findObra.mockResolvedValue(
      obra({ state: 'en_curso', openIssueKey: 'issue:5' }),
    );
    await service.transitionObra(9, tr('finalizar'), ACTOR);
    expect(
      incidencias.transitionObraIfRevision.mock.calls[1][2].openIssueKey,
    ).toBeNull();
  });

  it('a stale revision on a work is 409 and nothing is written', async () => {
    const { service, incidencias, audit } = build();
    const err = await errorOf(
      service.transitionObra(
        9,
        {
          action: 'iniciar',
          expectedRevision: '2026-01-01T00:00:00.000Z',
        } as TransitionObraDto,
        ACTOR,
      ),
    );
    expect(codeOf(err)).toBe('REVISION_CONFLICT');
    expect(incidencias.transitionObraIfRevision).not.toHaveBeenCalled();
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('a successful move is audited with the state before and after', async () => {
    const { service, audit } = build();
    await service.transitionObra(9, tr('iniciar'), ACTOR);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'obra.iniciar',
        metadata: {
          before: { state: 'programada' },
          after: { state: 'en_curso' },
        },
      }),
    );
  });
});
