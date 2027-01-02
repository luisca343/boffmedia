import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { PoblacionService } from './poblacion.service';

import { liveWorlds } from '../../wingull/live-worlds';
jest.mock('../../wingull/live-worlds', () => ({
  liveWorlds: jest.fn(async () => new Map()),
}));

const CITIZEN = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const OFFICER = 'cccccccc-3333-4333-8333-cccccccccccc';
const IMPOSTOR = 'dddddddd-4444-4444-8444-dddddddddddd';

function build() {
  const repo = {
    getActiveBuscadoUuids: jest.fn().mockResolvedValue(new Set([CITIZEN])),
    getPendingMultaCounts: jest.fn().mockResolvedValue(new Map([[CITIZEN, 2]])),
    listUsers: jest.fn().mockResolvedValue({
      items: [{ uuid: CITIZEN, username: 'Ash' }],
      total: 1,
    }),
    listAllUsers: jest
      .fn()
      .mockResolvedValue([{ uuid: CITIZEN, username: 'Ash' }]),
    findUserByUuid: jest.fn().mockResolvedValue({
      uuid: CITIZEN,
      username: 'Ash',
    }),
    hasActiveBuscado: jest.fn().mockResolvedValue(true),
    countPendingMultas: jest.fn().mockResolvedValue(2),
    findBoffmediaUserByUuid: jest.fn().mockResolvedValue({ id: 1 }),
    findRoleByName: jest.fn().mockResolvedValue({ id: 9 }),
    grantRole: jest.fn().mockResolvedValue(undefined),
    listOfficerHolders: jest.fn().mockResolvedValue([]),
    revokeRole: jest.fn().mockResolvedValue(undefined),
    deleteServicio: jest.fn().mockResolvedValue(undefined),
  };
  const service = new PoblacionService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    repo as any,
    { getAllPlots: jest.fn().mockResolvedValue([]) } as any,
    { listAllParcelaMetadata: jest.fn().mockResolvedValue([]) } as any,
    { log: jest.fn() } as any,
  );
  return { service, repo };
}

describe('PoblacionService census privacy', () => {
  it('a citizen (rank 0) gets no standing or pending fines in the list', async () => {
    const { service } = build();
    const out = await service.listCenso({} as any, { roles: [] });
    expect(out.items[0]).not.toHaveProperty('standing');
    expect(out.items[0]).not.toHaveProperty('multasPendientes');
  });

  it('an anonymous caller is treated as rank 0', async () => {
    const { service } = build();
    const out = await service.listCenso({} as any, undefined);
    expect(out.items[0]).not.toHaveProperty('standing');
  });

  it('a rank-0 standing filter is ignored, so it cannot leak the standing', async () => {
    const { service, repo } = build();
    await service.listCenso({ standing: 'sancionado' } as any, { roles: [] });
    expect(repo.listAllUsers).not.toHaveBeenCalled();
    expect(repo.listUsers).toHaveBeenCalledTimes(1);
  });

  it('an Agente sees standing and pending fines', async () => {
    const { service } = build();
    const out = await service.listCenso({} as any, {
      roles: [USER_ROLES.WINGULL2_GOBIERNO],
    });
    expect(out.items[0]).toMatchObject({
      standing: 'sancionado',
      multasPendientes: 2,
    });
  });

  it('getCiudadano strips standing for rank 0 and keeps it for staff', async () => {
    const { service } = build();
    const plain = await service.getCiudadano(CITIZEN, { roles: [] });
    expect(plain).not.toHaveProperty('standing');
    expect(plain).not.toHaveProperty('multasPendientes');
    const staff = await service.getCiudadano(CITIZEN, {
      roles: [USER_ROLES.WINGULL2_INSPECTOR],
    });
    expect(staff).toMatchObject({
      standing: 'sancionado',
      multasPendientes: 2,
    });
  });
});

describe('PoblacionService.grantRole — actor from the session', () => {
  it('records the session officer', async () => {
    const { service, repo } = build();
    await service.grantRole(
      CITIZEN,
      { role: 'WINGULL2_AGENTE' } as any,
      OFFICER,
    );
    expect(repo.grantRole).toHaveBeenCalledWith(1, 9);
  });

  it('a different actorUuid in the body is 403 and grants nothing', async () => {
    const { service, repo } = build();
    const err = await service
      .grantRole(
        CITIZEN,
        { role: 'WINGULL2_AGENTE', actorUuid: IMPOSTOR } as any,
        OFFICER,
      )
      .catch((e: unknown) => e);
    expect((err as any).getStatus()).toBe(403);
    expect(repo.grantRole).not.toHaveBeenCalled();
  });
});

describe('PoblacionService census online and filters', () => {
  const FRESH = new Date(Date.now() - 60_000);
  const STALE = new Date(Date.now() - 6 * 60_000);

  it('online is true only when last seen within 5 minutes', async () => {
    const { service, repo } = build();
    repo.listUsers.mockResolvedValue({
      items: [
        { uuid: CITIZEN, username: 'Ash', lastSeenAt: FRESH },
        { uuid: OFFICER, username: 'Brock', lastSeenAt: STALE },
        { uuid: IMPOSTOR, username: 'Misty', lastSeenAt: null },
      ],
      total: 3,
    });
    const out = await service.listCenso({} as any, { roles: [] });
    expect(out.items.map((i) => i.online)).toEqual([true, false, false]);
  });

  it('filters by live game state before pagination, even without a socket', async () => {
    const { service, repo } = build();
    repo.listAllUsers.mockResolvedValue([
      { uuid: OFFICER, username: 'Brock', lastSeenAt: FRESH },
      { uuid: CITIZEN, username: 'Ash', lastSeenAt: null },
    ]);
    jest.mocked(liveWorlds).mockResolvedValueOnce(
      new Map([
        [OFFICER, null],
        [CITIZEN, 'minecraft:overworld'],
      ]),
    );
    const out = await service.listCenso({ online: true, pageSize: 1 } as any, {
      roles: [],
    });
    expect(out.total).toBe(1);
    expect(out.items[0].uuid).toBe(CITIZEN);
  });

  it('filter=cargo restricts to the officer holders, for anyone', async () => {
    const { service, repo } = build();
    repo.listOfficerHolders.mockResolvedValue([
      { uuid: OFFICER, role: USER_ROLES.WINGULL2_AGENTE },
      { uuid: OFFICER, role: USER_ROLES.WINGULL2_GOBIERNO },
    ]);
    await service.listCenso({ filter: 'cargo' } as any, { roles: [] });
    expect(repo.listUsers.mock.calls[0][2].uuidIn).toEqual([OFFICER]);
  });

  it('filter=sanciones keeps only people with a standing other than bueno (staff)', async () => {
    const { service, repo } = build();
    repo.listAllUsers.mockResolvedValue([
      { uuid: CITIZEN, username: 'Ash', lastSeenAt: null },
      { uuid: OFFICER, username: 'Brock', lastSeenAt: null },
    ]);
    const out = await service.listCenso({ filter: 'sanciones' } as any, {
      roles: [USER_ROLES.WINGULL2_GOBIERNO],
    });
    expect(out.items.map((i) => i.uuid)).toEqual([CITIZEN]);
    expect(out.total).toBe(1);
  });

  it('filter=sanciones is ignored below rank 1, so it cannot leak the standing', async () => {
    const { service, repo } = build();
    const out = await service.listCenso({ filter: 'sanciones' } as any, {
      roles: [],
    });
    expect(repo.listAllUsers).not.toHaveBeenCalled();
    expect(out.items[0]).not.toHaveProperty('standing');
  });
});

describe('PoblacionService.revokeRole — guards', () => {
  const ALCALDE = USER_ROLES.WINGULL2_ALCALDE;

  it('an officer cannot remove their own badge', async () => {
    const { service, repo } = build();
    const err = await service
      .revokeRole(OFFICER, 'WINGULL2_AGENTE', {} as any, OFFICER)
      .catch((e: unknown) => e);
    expect((err as any).getStatus()).toBe(403);
    expect(repo.revokeRole).not.toHaveBeenCalled();
  });

  it('the last Alcalde cannot be removed', async () => {
    const { service, repo } = build();
    repo.listOfficerHolders.mockResolvedValue([
      { uuid: CITIZEN, role: ALCALDE },
    ]);
    const err = await service
      .revokeRole(CITIZEN, ALCALDE, {} as any, OFFICER)
      .catch((e: unknown) => e);
    expect((err as any).getStatus()).toBe(409);
    expect(repo.revokeRole).not.toHaveBeenCalled();
  });

  it('revoking another role while one Alcalde exists is not blocked', async () => {
    const { service, repo } = build();
    repo.listOfficerHolders.mockResolvedValue([
      { uuid: IMPOSTOR, role: ALCALDE },
      { uuid: CITIZEN, role: 'WINGULL2_INSPECTOR' },
    ]);
    await service.revokeRole(CITIZEN, ALCALDE, {} as any, OFFICER);
    expect(repo.revokeRole).toHaveBeenCalled();
  });

  it('with two Alcaldes one can go; with no post left they leave duty', async () => {
    const { service, repo } = build();
    repo.listOfficerHolders.mockResolvedValue([
      { uuid: CITIZEN, role: ALCALDE },
      { uuid: IMPOSTOR, role: ALCALDE },
    ]);
    await service.revokeRole(CITIZEN, ALCALDE, {} as any, OFFICER);
    expect(repo.revokeRole).toHaveBeenCalledWith(1, 9);
    expect(repo.deleteServicio).toHaveBeenCalledWith(CITIZEN);
  });

  it('keeping another post keeps the duty row', async () => {
    const { service, repo } = build();
    repo.listOfficerHolders.mockResolvedValue([
      { uuid: CITIZEN, role: 'WINGULL2_INSPECTOR' },
      { uuid: CITIZEN, role: 'WINGULL2_AGENTE' },
    ]);
    await service.revokeRole(CITIZEN, 'WINGULL2_INSPECTOR', {} as any, OFFICER);
    expect(repo.revokeRole).toHaveBeenCalled();
    expect(repo.deleteServicio).not.toHaveBeenCalled();
  });
});
