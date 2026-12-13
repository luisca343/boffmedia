import { AuditoriaService } from './auditoria.service';
import { RESERVED_UUID } from './entities/person-ref.entity';

const ACCUSED = 'eeeeeeee-5555-4555-8555-eeeeeeeeeeee';
const REPORTER = 'dddddddd-4444-4444-8444-dddddddddddd';
const OFFICER = 'cccccccc-3333-4333-8333-cccccccccccc';

const row = (
  id: number,
  action: string,
  actorUuid: string,
  target: string,
) => ({
  id,
  actorUuid,
  action,
  target,
  dep: 'seguridad',
  source: 'gobierno',
  createdAt: new Date(),
});

const rows = [
  row(1, 'create', REPORTER, 'denuncia DEN-1'),
  row(2, 'withdraw', REPORTER, 'denuncia DEN-1'),
  row(3, 'review', OFFICER, 'denuncia DEN-1'),
  row(4, 'create', REPORTER, 'denuncia DEN-2'),
  row(5, 'create', OFFICER, 'multa MUL-1'),
];

function build(reporters: Map<string, string>, total = 5) {
  const repo = {
    list: jest
      .fn()
      .mockResolvedValue({ items: rows, total, page: 1, pageSize: 20 }),
    reportersOfAccused: jest.fn().mockResolvedValue(reporters),
  };
  const people = {
    findUsernames: jest.fn().mockResolvedValue(
      new Map([
        [REPORTER, 'Reporter'],
        [OFFICER, 'Officer'],
      ]),
    ),
  };
  const service = new AuditoriaService(
    { error: jest.fn() } as any,
    repo as any,
    people as any,
  );
  return { service, repo };
}

describe('AuditoriaService.list — reporter masking for the accused', () => {
  it("blanks the actor of the reporter's rows on a report filed against the viewer, withdraw included", async () => {
    const { service, repo } = build(new Map([['DEN-1', REPORTER]]));
    const out = await service.list({} as any, ACCUSED);
    expect(repo.reportersOfAccused).toHaveBeenCalledWith(
      expect.arrayContaining(['DEN-1', 'DEN-2']),
      ACCUSED,
    );
    const byId = new Map(out.items.map((i) => [i.id, i]));
    for (const id of [1, 2]) {
      expect(byId.get(id)?.actorUuid).toBe(RESERVED_UUID);
      expect(byId.get(id)?.actor?.username).toBe('Reservado');
    }
    // The officer's own row on the same report, a report against someone else, and a fine stay.
    expect(byId.get(3)?.actor?.username).toBe('Officer');
    expect(byId.get(4)?.actor?.username).toBe('Reporter');
    expect(byId.get(5)?.actor?.username).toBe('Officer');
    expect(JSON.stringify(out)).not.toContain(
      `"actorUuid":"${REPORTER}"` + ',"action":"withdraw"',
    );
  });

  it('a withdraw row is blanked even if the actor were not matched by uuid', async () => {
    const { service } = build(new Map([['DEN-1', OFFICER]]));
    const out = await service.list({} as any, ACCUSED);
    expect(out.items.find((i) => i.id === 2)?.actorUuid).toBe(RESERVED_UUID);
  });

  it('filtering by actor asks the repository to exclude the masked rows and trusts its total', async () => {
    // The repository counts without the hidden rows (WHERE), so the total is not adjusted per page.
    const { service, repo } = build(new Map([['DEN-1', REPORTER]]), 0);
    const query = { actorUuid: REPORTER } as any;
    const out = await service.list(query, ACCUSED);
    expect(repo.list).toHaveBeenCalledWith(query, ACCUSED);
    expect(out.items.map((i) => i.id)).toEqual([3, 4, 5]);
    expect(out.total).toBe(0);
  });

  it('a viewer who is not the accused sees everything', async () => {
    const { service } = build(new Map());
    const out = await service.list({} as any, OFFICER);
    expect(out.items.every((i) => i.actorUuid !== RESERVED_UUID)).toBe(true);
    expect(out.items.find((i) => i.id === 2)?.actor?.username).toBe('Reporter');
  });
});
