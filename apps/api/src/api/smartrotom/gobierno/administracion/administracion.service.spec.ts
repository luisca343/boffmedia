import { AdministracionService } from './administracion.service';

const SESSION = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const FORGED = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';

function build() {
  const repo = {
    findNpcSkin: jest.fn().mockResolvedValue({ skin: 's' }),
    createNpcSkin: jest.fn().mockResolvedValue({ skin: 's', npcs: null }),
    updateNpcSkin: jest.fn().mockResolvedValue({ skin: 's', npcs: null }),
    deleteNpcSkin: jest.fn().mockResolvedValue(undefined),
    recordMegafonia: jest.fn().mockResolvedValue(undefined),
    listMegafonia: jest.fn().mockResolvedValue([]),
    createCartel: jest.fn().mockResolvedValue({ id: 1, name: 'c' }),
    findCartel: jest.fn().mockResolvedValue({
      id: 1,
      name: 'c',
      highway: 'h',
      destinations: [],
      createdByUuid: SESSION,
      createdAt: new Date(),
      updatedAt: new Date(),
    }),
    updateCartel: jest.fn().mockResolvedValue(undefined),
    deleteCartel: jest.fn().mockResolvedValue(undefined),
  };
  const wingull = { globalchat: jest.fn().mockResolvedValue(undefined) };
  const audit = { log: jest.fn().mockResolvedValue(undefined) };
  const service = new AdministracionService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    repo as any,
    wingull as any,
    { create: jest.fn().mockResolvedValue(undefined) } as any,
    { findUsernames: jest.fn().mockResolvedValue(new Map()) } as any,
    audit as any,
  );
  return { service, repo, wingull, audit };
}

describe('AdministracionService — identity comes from the session', () => {
  it('sendMegafonia: sender is the session, never dto.byUuid', async () => {
    const { service, repo, wingull, audit } = build();
    await service.sendMegafonia(
      { speaker: 'Alcaldía', text: 'hola', byUuid: FORGED },
      SESSION,
    );
    expect(wingull.globalchat).toHaveBeenCalledWith(
      SESSION,
      expect.any(String),
    );
    expect(repo.recordMegafonia).toHaveBeenCalledWith(
      expect.anything(),
      SESSION,
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ actorUuid: SESSION }),
    );
  });

  it('createNpcSkin: audit actor is the session, never dto.actorUuid', async () => {
    const { service, repo, audit } = build();
    repo.findNpcSkin.mockResolvedValue(null);
    await service.createNpcSkin(
      { skin: 's', actorUuid: FORGED } as any,
      SESSION,
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ actorUuid: SESSION }),
    );
  });

  it('updateNpcSkin: audit actor is the session, never dto.actorUuid', async () => {
    const { service, audit } = build();
    await service.updateNpcSkin('s', { actorUuid: FORGED } as any, SESSION);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ actorUuid: SESSION }),
    );
  });

  it('createCartel: createdBy is the session, never dto.createdBy', async () => {
    const { service, repo, audit } = build();
    await service.createCartel(
      { name: 'c', highway: 'h', createdBy: FORGED },
      SESSION,
    );
    expect(repo.createCartel).toHaveBeenCalledWith(expect.anything(), SESSION);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ actorUuid: SESSION }),
    );
  });
});
