import { NotFoundError } from '@/common/errors/domain-error';
import { OFICIOS as SHARED_OFICIOS } from '@boffmedia/shared/oficios';
import type { GobiernoOficio } from '@/_db/schema/SmartRotomGobierno';
import { OFICIOS, type OficioId } from './oficios.constants';
import { OficiosService } from './oficios.service';

// Service tests inject their own client and never need a configured game endpoint.
jest.mock('@api/_utils/http/wingull-http', () => ({}));

const MECANICO = 'WINGULL2_MECANICO' as const;
const GRUISTA = 'WINGULL2_GRUISTA' as const;
const CONDUCTOR = 'WINGULL2_CONDUCTOR_AUTOBUS' as const;
const AIDA = '11111111-1111-4111-8111-111111111111';
const BETO = '22222222-2222-4222-8222-222222222222';
const ALCALDE = '99999999-9999-4999-8999-999999999999';

/** The two tables in memory, with the same rules the SQL has. */
class FakeRepository {
  rows: GobiernoOficio[] = [];
  server = new Map<string, Date>();

  list = async () => this.rows.map((r) => ({ ...r }));
  listServer = async () =>
    [...this.server].map(([oficio, at]) => ({
      oficio,
      importedAt: at,
      checkedAt: at,
    }));
  forPerson = async (uuid: string) =>
    this.rows.filter((r) => r.uuid === uuid).map((r) => ({ ...r }));

  put(uuid: string, oficio: OficioId, change: Partial<GobiernoOficio>) {
    const row = this.rows.find((r) => r.uuid === uuid && r.oficio === oficio);
    if (row) Object.assign(row, change);
    else {
      this.rows.push({
        uuid,
        oficio,
        active: true,
        grantedBy: null,
        grantedAt: new Date(),
        revokedBy: null,
        revokedAt: null,
        appliedAt: null,
        ...change,
      });
    }
  }

  grant = async (uuid: string, oficio: OficioId, by: string) =>
    this.put(uuid, oficio, { active: true, grantedBy: by, appliedAt: null });
  revoke = async (uuid: string, oficio: OficioId, by: string) =>
    this.put(uuid, oficio, { active: false, revokedBy: by, appliedAt: null });
  setApplied = async (
    uuid: string,
    oficio: OficioId,
    active: boolean,
    appliedAt: Date | null,
  ) => {
    const row = this.rows.find(
      (r) => r.uuid === uuid && r.oficio === oficio && r.active === active,
    );
    if (row) row.appliedAt = appliedAt;
  };
  importOnce = async (oficio: OficioId, uuids: readonly string[]) => {
    if (this.server.has(oficio)) return [];
    this.server.set(oficio, new Date());
    const fresh = uuids.filter(
      (u) => !this.rows.some((r) => r.uuid === u && r.oficio === oficio),
    );
    fresh.forEach((u) => this.put(u, oficio, { appliedAt: new Date() }));
    return fresh;
  };
  touchServer = async () => undefined;
}

function setup() {
  const repository = new FakeRepository();
  const poblacion = {
    findUserByUuid: jest.fn(async (uuid: string) =>
      uuid === AIDA || uuid === BETO ? { uuid, username: 'x' } : null,
    ),
  };
  const people = {
    findUsernames: jest.fn(
      async () =>
        new Map([
          [AIDA, 'Aida'],
          [ALCALDE, 'Luis'],
        ]),
    ),
  };
  const audit = { log: jest.fn().mockResolvedValue(undefined) };
  const client = {
    apply: jest.fn(
      async (_uuid: string, _list: readonly OficioId[]) =>
        [MECANICO] as OficioId[] | null,
    ),
  };
  const service = new OficiosService(
    repository as any,
    poblacion as any,
    people as any,
    audit as any,
    client as any,
  );
  return { service, repository, audit, client };
}

const report = (...uuids: string[]) =>
  ({ oficios: [{ id: MECANICO, uuids }] }) as any;

describe('OficiosService', () => {
  it('has the same list as packages/shared, all of them WINGULL2_ and none an administrator', () => {
    expect(OFICIOS).toEqual(SHARED_OFICIOS);
    expect(OFICIOS).toEqual([MECANICO, GRUISTA, CONDUCTOR]);
    for (const id of OFICIOS) {
      expect(id).toMatch(/^WINGULL2_[A-Z_]+$/);
      expect(id).not.toBe('WINGULL2_ADMIN');
    }
  });

  it('keeps the other trades when a driver loses one job', async () => {
    const { service, client } = setup();
    client.apply.mockResolvedValue([...OFICIOS]);
    for (const id of OFICIOS) await service.grant(id, AIDA, ALCALDE);
    expect(client.apply).toHaveBeenLastCalledWith(AIDA, [...OFICIOS]);
    const list = await service.revoke(GRUISTA, AIDA, ALCALDE);
    expect(client.apply).toHaveBeenLastCalledWith(AIDA, [MECANICO, CONDUCTOR]);
    expect(list.map((o) => o.holders.length)).toEqual([1, 0, 1]);
    expect(list.map((o) => o.pending)).toEqual([0, 0, 0]);
    await service.revoke(CONDUCTOR, AIDA, ALCALDE);
    expect(client.apply).toHaveBeenLastCalledWith(AIDA, [MECANICO]);
  });

  it('tracks a missing bus group independently and reconciles a late report', async () => {
    const { service, client } = setup();
    client.apply.mockResolvedValue([GRUISTA]);
    await service.grant(GRUISTA, AIDA, ALCALDE);
    const list = await service.grant(CONDUCTOR, AIDA, ALCALDE);
    expect(list.map((o) => o.pending)).toEqual([0, 0, 1]);
    await service.sync({ oficios: [{ id: CONDUCTOR, uuids: [AIDA] }] });
    expect((await service.list()).map((o) => o.pending)).toEqual([0, 0, 0]);
    client.apply.mockResolvedValue(null);
    await service.revoke(CONDUCTOR, AIDA, ALCALDE);
    const stale = await service.sync({
      oficios: [{ id: CONDUCTOR, uuids: [AIDA] }],
    });
    expect(stale.oficios).toEqual([{ id: CONDUCTOR, uuids: [] }]);
    expect((await service.list())[1].holders[0].uuid).toBe(AIDA);
  });

  it('imports multiple memberships once per trade and person', async () => {
    const { service, audit } = setup();
    const input = { oficios: OFICIOS.map((id) => ({ id, uuids: [AIDA] })) };
    await service.sync(input);
    await service.sync(input);
    expect(audit.log).toHaveBeenCalledTimes(3);
    expect((await service.list()).map((o) => o.holders.length)).toEqual([
      1, 1, 1,
    ]);
  });

  it('gives a trade, tells the server and writes who did it', async () => {
    const { service, audit, client } = setup();
    const [mecanico] = await service.grant(MECANICO, AIDA, ALCALDE);
    expect(client.apply).toHaveBeenCalledWith(AIDA, [MECANICO]);
    expect(mecanico.pending).toBe(0);
    expect(mecanico.holders).toEqual([
      expect.objectContaining({
        uuid: AIDA,
        username: 'Aida',
        grantedBy: { uuid: ALCALDE, username: 'Luis' },
        applied: true,
      }),
    ]);
    expect(audit.log).toHaveBeenCalledWith({
      actorUuid: ALCALDE,
      action: 'grant',
      target: `oficio ${MECANICO} → ${AIDA}`,
      dep: 'poblacion',
    });
  });

  it('does nothing when the person already has it, or did not have it', async () => {
    const { service, audit, client } = setup();
    await service.grant(MECANICO, AIDA, ALCALDE);
    await service.grant(MECANICO, AIDA, ALCALDE);
    await service.revoke(MECANICO, BETO, ALCALDE);
    expect(client.apply).toHaveBeenCalledTimes(1);
    expect(audit.log).toHaveBeenCalledTimes(1);
  });

  it('refuses what is not a trade, and an unknown person', async () => {
    const { service, repository } = setup();
    for (const id of ['WINGULL2_ADMIN', 'wingull2_mecanico', 'constructor']) {
      await expect(service.grant(id, AIDA, ALCALDE)).rejects.toThrow(
        NotFoundError,
      );
      await expect(service.revoke(id, AIDA, ALCALDE)).rejects.toThrow(
        NotFoundError,
      );
    }
    await expect(service.grant(MECANICO, ALCALDE, ALCALDE)).rejects.toThrow(
      NotFoundError,
    );
    expect(repository.rows).toEqual([]);
  });

  it('keeps the change waiting when the server does not answer, and the comparison settles it', async () => {
    const { service, client } = setup();
    client.apply.mockResolvedValue(null);
    expect((await service.grant(MECANICO, AIDA, ALCALDE))[0]).toMatchObject({
      pending: 1,
      holders: [{ applied: false }],
    });

    expect(await service.sync(report())).toEqual({
      oficios: [{ id: MECANICO, uuids: [AIDA] }],
    });
    expect((await service.list())[0].pending).toBe(1);

    await service.sync(report(AIDA));
    expect((await service.list())[0]).toMatchObject({
      pending: 0,
      holders: [{ applied: true }],
    });
  });

  it('counts a removal the server has not applied, though the person is off the list', async () => {
    const { service, client } = setup();
    await service.grant(MECANICO, AIDA, ALCALDE);
    client.apply.mockResolvedValue(null);
    expect((await service.revoke(MECANICO, AIDA, ALCALDE))[0]).toMatchObject({
      pending: 1,
      holders: [],
    });
    client.apply.mockResolvedValue([MECANICO]);
    expect((await service.retry())[0].pending).toBe(0);
    expect(client.apply).toHaveBeenLastCalledWith(AIDA, []);
  });

  it('stays waiting when the server answers but the group is missing', async () => {
    const { service, client } = setup();
    client.apply.mockResolvedValue([]);
    expect((await service.grant(MECANICO, AIDA, ALCALDE))[0].pending).toBe(1);
  });

  it('retry stops at the first silence', async () => {
    const { service, client } = setup();
    client.apply.mockResolvedValue(null);
    await service.grant(MECANICO, AIDA, ALCALDE);
    await service.grant(MECANICO, BETO, ALCALDE);
    client.apply.mockClear();
    await service.retry();
    expect(client.apply).toHaveBeenCalledTimes(1);
  });

  it('takes in whoever the server already had, once, and writes them down', async () => {
    const { service, audit } = setup();
    await service.sync(report(AIDA));
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ actorUuid: 'system', action: 'import' }),
    );
    expect((await service.list())[0].holders).toEqual([
      expect.objectContaining({ uuid: AIDA, grantedBy: null, applied: true }),
    ]);

    // From then on this list decides: someone added by hand on the server is not in the answer.
    expect(await service.sync(report(AIDA, BETO))).toEqual({
      oficios: [{ id: MECANICO, uuids: [AIDA] }],
    });
    expect(audit.log).toHaveBeenCalledTimes(1);
  });

  it('the first comparison does not bring back who lost the trade here', async () => {
    const { service, client } = setup();
    await service.grant(MECANICO, AIDA, ALCALDE);
    client.apply.mockResolvedValue(null);
    await service.revoke(MECANICO, AIDA, ALCALDE);
    expect((await service.sync(report(AIDA))).oficios[0].uuids).toEqual([]);
  });

  it('shows as waiting a trade the server lost', async () => {
    const { service } = setup();
    await service.grant(MECANICO, AIDA, ALCALDE);
    await service.sync(report());
    expect((await service.list())[0].pending).toBe(1);
  });

  it('answers only for the trades the server reported', async () => {
    const { service } = setup();
    await service.grant(MECANICO, AIDA, ALCALDE);
    expect(await service.sync({ oficios: [] } as any)).toEqual({ oficios: [] });
  });

  it('sends in order, each time the list of that moment', async () => {
    const { service, repository, client } = setup();
    let free: () => void = () => undefined;
    client.apply.mockImplementationOnce(
      () => new Promise((done) => (free = () => done([MECANICO]))),
    );
    const giving = service.grant(MECANICO, AIDA, ALCALDE);
    await new Promise((r) => setImmediate(r));
    const taking = service.revoke(MECANICO, AIDA, ALCALDE);
    await new Promise((r) => setImmediate(r));
    expect(client.apply).toHaveBeenCalledTimes(1);
    free();
    await Promise.all([giving, taking]);
    expect(client.apply.mock.calls.map((c) => c[1])).toEqual([[MECANICO], []]);
    expect(repository.rows[0]).toMatchObject({ active: false });
    expect(repository.rows[0].appliedAt).not.toBeNull();
  });
});
