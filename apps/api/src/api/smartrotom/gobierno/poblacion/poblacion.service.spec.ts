import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { PoblacionService } from './poblacion.service';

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
      roles: [USER_ROLES.GOBIERNO],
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
      roles: [USER_ROLES.GOB_INSPECTOR],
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
    await service.grantRole(CITIZEN, { role: 'GOB_AGENTE' } as any, OFFICER);
    expect(repo.grantRole).toHaveBeenCalledWith(1, 9);
  });

  it('a different actorUuid in the body is 403 and grants nothing', async () => {
    const { service, repo } = build();
    const err = await service
      .grantRole(
        CITIZEN,
        { role: 'GOB_AGENTE', actorUuid: IMPOSTOR } as any,
        OFFICER,
      )
      .catch((e: unknown) => e);
    expect((err as any).getStatus()).toBe(403);
    expect(repo.grantRole).not.toHaveBeenCalled();
  });
});
