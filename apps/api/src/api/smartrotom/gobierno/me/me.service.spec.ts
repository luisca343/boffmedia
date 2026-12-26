import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { GOB_NEEDS } from '../_shared/ranks';
import { MeService } from './me.service';

const UUID = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const DAY = 24 * 60 * 60 * 1000;

function build(over: { fines?: any[]; reports?: any[]; appeals?: any[] } = {}) {
  const hacienda = {
    listMultas: jest
      .fn()
      .mockResolvedValue({ items: over.fines ?? [], total: 0 }),
  };
  const seguridad = {
    listDenuncias: jest
      .fn()
      .mockResolvedValue({ items: over.reports ?? [], total: 0 }),
    listAvisosByReporter: jest.fn().mockResolvedValue([]),
  };
  const appeals = over.appeals ?? [];
  const justicia = {
    findApelacionByMulta: jest.fn(
      async (id: number) => appeals.find((a) => a.multaId === id) ?? null,
    ),
  };
  const treasury = { playerBalance: jest.fn().mockResolvedValue(1234) };
  const population = {
    findUserByUuid: jest
      .fn()
      .mockResolvedValue({ uuid: UUID, username: 'Ash343' }),
  };
  const service = new MeService(
    treasury as any,
    hacienda as any,
    seguridad as any,
    justicia as any,
    population as any,
  );
  return { service, hacienda, seguridad, treasury, population };
}

const user = (roles: string[], mcUuid: string | null = UUID) => ({
  userId: 1,
  username: 'Ash',
  roles,
  mcUuid: mcUuid ?? undefined,
});

describe('MeService.me', () => {
  it('resolves the Minecraft name by UUID without promoting an in-game session', async () => {
    const { service, population } = build();
    const me = await service.me({ ...user([]), tokenType: 'ingame' });
    expect(population.findUserByUuid).toHaveBeenCalledWith(UUID);
    expect(me).toMatchObject({ username: 'Ash343', isAdmin: false, rank: 0 });
  });

  it('never sends the website name as a skin when the player is missing or unlinked', async () => {
    const { service, population } = build();
    population.findUserByUuid.mockResolvedValue(null);
    expect((await service.me(user([]))).username).toBeNull();
    expect((await service.me(user([], null))).username).toBeNull();
    expect(population.findUserByUuid).toHaveBeenCalledTimes(1);
  });

  it('a citizen: rank 0, every action off with its reason, balance read', async () => {
    const { service, treasury } = build();
    const me = await service.me(user([]));
    expect(me).toMatchObject({
      uuid: UUID,
      username: 'Ash343',
      rank: 0,
      isAdmin: false,
      balance: 1234,
    });
    expect(Object.keys(me.actions).sort()).toEqual(
      Object.keys(GOB_NEEDS).sort(),
    );
    expect(Object.values(me.actions).every((a) => !a.ok && !!a.why)).toBe(true);
    expect(treasury.playerBalance).toHaveBeenCalledWith(UUID);
  });

  it('an Agente can multar but not anularMulta', async () => {
    const { service } = build();
    const me = await service.me(user([USER_ROLES.WINGULL2_AGENTE]));
    expect(me.rank).toBe(1);
    expect(me.actions.multar.ok).toBe(true);
    expect(me.actions.anularMulta.ok).toBe(false);
    expect(me.actions.anularMulta.why).toMatch(/Inspector/);
  });

  it('an Inspector can anularMulta but not publicar', async () => {
    const { service } = build();
    const me = await service.me(user([USER_ROLES.WINGULL2_INSPECTOR]));
    expect(me.rank).toBe(2);
    expect(me.actions.anularMulta.ok).toBe(true);
    expect(me.actions.publicar.ok).toBe(false);
  });

  it('an Alcalde can do everything', async () => {
    const { service } = build();
    const me = await service.me(user([USER_ROLES.WINGULL2_ALCALDE]));
    expect(me.rank).toBe(3);
    expect(Object.values(me.actions).every((a) => a.ok)).toBe(true);
  });

  it('an admin is rank 3 and flagged isAdmin', async () => {
    const { service } = build();
    const me = await service.me(user([USER_ROLES.WINGULL2_ADMIN]));
    expect(me.rank).toBe(3);
    expect(me.isAdmin).toBe(true);
  });

  it('no linked Minecraft identity: uuid null, balance 0, every action off even for staff', async () => {
    const { service, treasury } = build();
    const me = await service.me(user([USER_ROLES.WINGULL2_ALCALDE], null));
    expect(me.uuid).toBeNull();
    expect(me.balance).toBe(0);
    expect(Object.values(me.actions).every((a) => !a.ok)).toBe(true);
    expect(me.actions.multar.why).toMatch(/Minecraft/);
    expect(treasury.playerBalance).not.toHaveBeenCalled();
  });
});

describe('MeService.tramites', () => {
  it('no identity returns empty lists without reading anything', async () => {
    const { service, hacienda, seguridad } = build();
    const out = await service.tramites(user([], null));
    expect(out).toEqual({
      multas: [],
      denuncias: [],
      apelaciones: [],
      avisos: [],
    });
    expect(hacienda.listMultas).not.toHaveBeenCalled();
    expect(seguridad.listDenuncias).not.toHaveBeenCalled();
  });

  it("lists the caller's own avisos with their order code, never the reporter", async () => {
    const { service, seguridad } = build();
    seguridad.listAvisosByReporter.mockResolvedValue([
      {
        buscadoCode: 'BUS-1',
        aviso: {
          id: 4,
          code: 'V-0004',
          place: 'Puerto',
          text: 'Lo vi entrar',
          status: 'confirmed',
          resolution: null,
          reporterUuid: UUID,
          createdAt: new Date(1),
          updatedAt: new Date(2),
        },
      },
    ]);
    const out = await service.tramites(user([]));
    expect(seguridad.listAvisosByReporter).toHaveBeenCalledWith(UUID, 100);
    expect(out.avisos).toEqual([
      expect.objectContaining({
        code: 'V-0004',
        buscadoCode: 'BUS-1',
        status: 'confirmed',
        resolvedAt: new Date(2),
      }),
    ]);
    expect(out.avisos[0]).not.toHaveProperty('reporterUuid');
  });

  it("reads only the caller's own fines and reports", async () => {
    const { service, hacienda, seguridad } = build();
    await service.tramites(user([]));
    expect(hacienda.listMultas).toHaveBeenCalledWith(1, 100, { player: UUID });
    expect(seguridad.listDenuncias).toHaveBeenCalledWith(1, 100, {
      reporter: UUID,
    });
  });

  it('fines carry no issuer or report link, and appeal eligibility with its reason', async () => {
    const fine = (id: number, over: Record<string, unknown>) => ({
      id,
      code: `MUL-${id}`,
      playerUuid: UUID,
      amount: 100,
      status: 'pending',
      reason: 'r',
      issuedByUuid: 'officer',
      denunciaId: 5,
      paidAt: null,
      createdAt: new Date(),
      ...over,
    });
    const { service } = build({
      fines: [
        fine(1, {}),
        fine(2, { status: 'cancelled' }),
        fine(3, {}),
        fine(4, { status: 'paid', paidAt: new Date(Date.now() - 9 * DAY) }),
      ],
      appeals: [
        {
          id: 70,
          code: 'APE-1',
          multaId: 3,
          status: 'pending',
          grounds: 'g',
          decision: null,
          createdAt: new Date(),
          resolvedAt: null,
        },
      ],
    });
    const out = await service.tramites(user([]));
    const [a, b, c, d] = out.multas;
    expect(a.canAppeal).toBe(true);
    expect(b).toMatchObject({ canAppeal: false });
    expect(c).toMatchObject({ canAppeal: false, appealId: 70 });
    expect(d.canAppeal).toBe(false);
    expect(d.appealWhy).toMatch(/7 días/);
    for (const m of out.multas) {
      expect(m).not.toHaveProperty('issuedByUuid');
      expect(m).not.toHaveProperty('issuedBy');
      expect(m).not.toHaveProperty('denunciaId');
    }
    expect(out.multas.map((m) => m.overdue)).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(out.apelaciones).toHaveLength(1);
    expect(out.apelaciones[0].multaCode).toBe('MUL-3');
  });

  it('derives overdue from expiresAt: past due and unappealed only', async () => {
    const fine = (id: number, over: Record<string, unknown>) => ({
      id,
      code: `MUL-${id}`,
      playerUuid: UUID,
      amount: 100,
      status: 'pending',
      reason: 'r',
      paidAt: null,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() - DAY),
      ...over,
    });
    const { service } = build({
      fines: [
        fine(1, {}),
        fine(2, { expiresAt: new Date(Date.now() + DAY) }),
        fine(3, { expiresAt: null }),
        fine(4, {}),
        fine(5, { status: 'paid', paidAt: new Date() }),
        fine(6, {}),
      ],
      appeals: [
        {
          id: 71,
          code: 'APE-2',
          multaId: 4,
          status: 'pending',
          grounds: 'g',
          decision: null,
          createdAt: new Date(),
          resolvedAt: null,
        },
        {
          id: 72,
          code: 'APE-3',
          multaId: 6,
          status: 'overturned',
          grounds: 'g',
          decision: 'no',
          createdAt: new Date(),
          resolvedAt: new Date(),
        },
      ],
    });
    const out = await service.tramites(user([]));
    // Only an OPEN appeal (pending/reviewing) lifts «Vencida»; a decided one does not.
    expect(out.multas.map((m) => m.overdue)).toEqual([
      true,
      false,
      false,
      false,
      false,
      true,
    ]);
    expect(out.multas[2].expiresAt).toBeNull();
  });
});
