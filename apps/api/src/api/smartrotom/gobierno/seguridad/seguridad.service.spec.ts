import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ForbiddenError } from '@/common/errors/domain-error';
import { ActorContext } from '@api/_utils/auth/actor';
import { SeguridadService } from './seguridad.service';

const PLAYER = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const REACHED = 'reached business logic';

const NO_IDENTITY: ActorContext = { serverAuthed: false };
const SELF: ActorContext = { serverAuthed: false, mcUuid: PLAYER };
const SERVER: ActorContext = { serverAuthed: true };

// The repository write after the ownership gate throws a sentinel: seeing it
// proves the request got past the gate, without faking the rest of the flow.
function build() {
  const repo = {
    createDenuncia: jest.fn().mockRejectedValue(new Error(REACHED)),
  };
  const service = new SeguridadService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    repo as any,
    { findUsernames: jest.fn() } as any,
    { log: jest.fn() } as any,
    {} as any,
    { emit: jest.fn() } as any,
    { notify: jest.fn() } as any,
  );
  return { service, repo };
}

const denuncia = { reporterUuid: PLAYER, description: 'griefing' };

describe('SeguridadService.createDenuncia — actor identity', () => {
  it('a session without mcUuid is 403 ACTOR_NOT_SELF', async () => {
    const { service, repo } = build();
    const err = await service
      .createDenuncia(denuncia as any, NO_IDENTITY)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ForbiddenError);
    expect((err as ForbiddenError).code).toBe(ApiErrorCode.ACTOR_NOT_SELF);
    expect(repo.createDenuncia).not.toHaveBeenCalled();
  });

  it('a linked user reporting as themselves is allowed', async () => {
    const { service } = build();
    await expect(service.createDenuncia(denuncia as any, SELF)).rejects.toThrow(
      REACHED,
    );
  });

  it('the game server is allowed', async () => {
    const { service } = build();
    await expect(
      service.createDenuncia(denuncia as any, SERVER),
    ).rejects.toThrow(REACHED);
  });
});

// ---- Staff identity comes from the session ----

const OFFICER = 'cccccccc-3333-4333-8333-cccccccccccc';
const IMPOSTOR = 'dddddddd-4444-4444-8444-dddddddddddd';

function buildStaff() {
  const repo = {
    createBuscado: jest.fn().mockResolvedValue({ id: 1, code: 'BUS-1' }),
    findBuscado: jest.fn().mockResolvedValue({
      id: 1,
      code: 'BUS-1',
      status: 'active',
      bounty: 400,
      playerUuid: PLAYER,
    }),
    captureBuscado: jest.fn().mockResolvedValue(true),
    setBuscadoPayout: jest.fn().mockResolvedValue(undefined),
    releaseBuscadoCapture: jest.fn().mockResolvedValue(true),
    findFirstConfirmedAviso: jest.fn().mockResolvedValue(null),
    confirmPendingAvisos: jest.fn().mockResolvedValue([]),
    findDenuncia: jest
      .fn()
      .mockResolvedValue({ id: 2, code: 'DEN-1', status: 'pending' }),
    resolveDenuncia: jest.fn().mockResolvedValue(undefined),
  };
  const treasury = {
    debit: jest.fn().mockResolvedValue(11),
    getBalance: jest.fn().mockResolvedValue(10_000),
  };
  const notices = { notify: jest.fn() };
  const service = new SeguridadService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    repo as any,
    { findUsernames: jest.fn() } as any,
    { log: jest.fn() } as any,
    treasury as any,
    { emit: jest.fn() } as any,
    notices as any,
  );
  // The success paths end in a re-read that is not under test.
  jest.spyOn(service, 'getBuscado').mockResolvedValue({ id: 1 } as any);
  jest.spyOn(service, 'getDenuncia').mockResolvedValue({ id: 2 } as any);
  return { service, repo, treasury, notices };
}

describe('SeguridadService — officer identity from the session', () => {
  it('createBuscado records the session officer as reporter', async () => {
    const { service, repo } = buildStaff();
    await service.createBuscado({ playerUuid: PLAYER } as any, OFFICER);
    expect(repo.createBuscado.mock.calls[0][0].reportedBy).toBe(OFFICER);
  });

  it('createBuscado with a different reportedBy in the body is 403 and writes nothing', async () => {
    const { service, repo } = buildStaff();
    const err = await service
      .createBuscado({ reportedBy: IMPOSTOR } as any, OFFICER)
      .catch((e: unknown) => e);
    expect((err as any).getStatus()).toBe(403);
    expect((err as any).getResponse().code).toBe(ApiErrorCode.ACTOR_NOT_SELF);
    expect(repo.createBuscado).not.toHaveBeenCalled();
  });

  it('the wanted-order notice opens the order in Se busca', async () => {
    const { service, notices } = buildStaff();
    await service.createBuscado({ playerUuid: PLAYER } as any, OFFICER);
    expect(notices.notify.mock.calls[0][1].link).toBe(
      '/smartrotom/gobierno/se-busca?id=BUS-1',
    );
  });

  it('a reportedBy equal to the session is accepted', async () => {
    const { service, repo } = buildStaff();
    await service.createBuscado({ reportedBy: OFFICER } as any, OFFICER);
    expect(repo.createBuscado).toHaveBeenCalledTimes(1);
  });

  it('resolveDenuncia resolves as the session officer', async () => {
    const { service, repo } = buildStaff();
    await service.resolveDenuncia(
      2,
      { status: 'resolved', resolution: 'ok' } as any,
      OFFICER,
    );
    expect(repo.resolveDenuncia).toHaveBeenCalledWith(
      2,
      'resolved',
      'ok',
      OFFICER,
    );
  });

  it('resolveDenuncia with a different resolvedBy is 403', async () => {
    const { service, repo } = buildStaff();
    const err = await service
      .resolveDenuncia(2, { resolvedBy: IMPOSTOR } as any, OFFICER)
      .catch((e: unknown) => e);
    expect((err as any).getStatus()).toBe(403);
    expect(repo.resolveDenuncia).not.toHaveBeenCalled();
  });

  it('captureBuscado pays the bounty to the session officer', async () => {
    const { service, treasury, repo } = buildStaff();
    await service.captureBuscado(1, {} as any, OFFICER);
    expect(treasury.debit.mock.calls[0][0]).toBe(OFFICER);
    expect(treasury.debit.mock.calls[0][4]).toBe('bounty:buscado:1');
    expect(repo.captureBuscado).toHaveBeenCalledWith(1, OFFICER);
    expect(repo.setBuscadoPayout).toHaveBeenCalledWith(1, 11);
  });

  it('captureBuscado naming someone else as captor is 403 and pays nothing', async () => {
    const { service, treasury } = buildStaff();
    const err = await service
      .captureBuscado(1, { capturedBy: IMPOSTOR } as any, OFFICER)
      .catch((e: unknown) => e);
    expect((err as any).getStatus()).toBe(403);
    expect(treasury.debit).not.toHaveBeenCalled();
  });
});

// ---- Withdraw and notices (RF-36, RF-39) ----

const REPORTER = 'dddddddd-4444-4444-8444-dddddddddddd';
const ACCUSED = 'eeeeeeee-5555-4555-8555-eeeeeeeeeeee';

function buildReport(status = 'pending') {
  const repo = {
    findDenuncia: jest.fn().mockResolvedValue({
      id: 2,
      code: 'DEN-1',
      status,
      reporterUuid: REPORTER,
      accusedUuid: ACCUSED,
    }),
    resolveDenuncia: jest.fn().mockResolvedValue(undefined),
    updateDenuncia: jest.fn().mockResolvedValue(undefined),
  };
  const notices = { notify: jest.fn() };
  const service = new SeguridadService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    repo as any,
    { findUsernames: jest.fn() } as any,
    { log: jest.fn() } as any,
    {} as any,
    { emit: jest.fn() } as any,
    notices as any,
  );
  jest.spyOn(service, 'getDenuncia').mockResolvedValue({ id: 2 } as any);
  return { service, repo, notices };
}

describe('SeguridadService.withdrawDenuncia', () => {
  it('the reporter dismisses an open report with the withdrawn resolution', async () => {
    for (const status of ['pending', 'reviewing']) {
      const { service, repo } = buildReport(status);
      await service.withdrawDenuncia(2, REPORTER);
      expect(repo.resolveDenuncia).toHaveBeenCalledWith(
        2,
        'dismissed',
        'Retirada por quien la presentó',
        null,
      );
    }
  });

  it('stores no resolver, so the reporter never surfaces as one', async () => {
    const { service, repo } = buildReport('pending');
    await service.withdrawDenuncia(2, REPORTER);
    expect(repo.resolveDenuncia.mock.calls[0][3]).toBeNull();
  });

  it('anyone else is 403 ACTOR_NOT_SELF and nothing is written', async () => {
    const { service, repo } = buildReport();
    const err = await service
      .withdrawDenuncia(2, ACCUSED)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ForbiddenError);
    expect((err as ForbiddenError).code).toBe(ApiErrorCode.ACTOR_NOT_SELF);
    expect(repo.resolveDenuncia).not.toHaveBeenCalled();
  });

  it('a closed report cannot be withdrawn', async () => {
    const { service, repo } = buildReport('resolved');
    await expect(service.withdrawDenuncia(2, REPORTER)).rejects.toThrow(
      'already resolved',
    );
    expect(repo.resolveDenuncia).not.toHaveBeenCalled();
  });
});

describe('SeguridadService — notices', () => {
  it('resolving a report tells only the reporter, never the accused', async () => {
    const { service, notices } = buildReport();
    await service.resolveDenuncia(
      2,
      { status: 'resolved', resolution: 'ok' } as any,
      OFFICER,
    );
    expect(notices.notify).toHaveBeenCalledTimes(1);
    expect(notices.notify.mock.calls[0][0]).toBe(REPORTER);
  });

  it('moving a report to review tells the reporter once', async () => {
    const { service, notices } = buildReport('pending');
    await service.updateDenuncia(2, { status: 'reviewing' } as any, OFFICER);
    expect(notices.notify).toHaveBeenCalledWith(REPORTER, expect.anything());
  });
});

describe('SeguridadService — servicio (duty)', () => {
  const FRESH = new Date(Date.now() - 30_000);
  function buildDuty(rows: any[] = []) {
    const repo = {
      listServicio: jest.fn().mockResolvedValue(rows),
      enterServicio: jest.fn().mockResolvedValue(true),
      leaveServicio: jest.fn().mockResolvedValue(true),
      appendBitacora: jest.fn().mockResolvedValue([]),
    };
    const audit = { log: jest.fn() };
    const service = new SeguridadService(
      { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
      repo as any,
      {
        findUsernames: jest.fn().mockResolvedValue(new Map([[PLAYER, 'Ash']])),
      } as any,
      audit as any,
      {} as any,
      { emit: jest.fn() } as any,
      { notify: jest.fn() } as any,
    );
    return { service, repo, audit };
  }

  it('entering duty writes «Entra de servicio» to the bitácora', async () => {
    const { service, repo } = buildDuty();
    await service.setServicio(true, PLAYER, { roles: [] });
    expect(repo.enterServicio).toHaveBeenCalledWith(PLAYER);
    expect(repo.appendBitacora).toHaveBeenCalledWith({
      uuid: PLAYER,
      text: 'Entra de servicio',
      tone: 'ok',
    });
  });

  it('leaving duty writes «Sale de servicio»', async () => {
    const { service, repo } = buildDuty();
    await service.setServicio(false, PLAYER, { roles: [] });
    expect(repo.leaveServicio).toHaveBeenCalledWith(PLAYER);
    expect(repo.appendBitacora).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'Sale de servicio' }),
    );
  });

  it('asking for the state they are already in writes nothing', async () => {
    const { service, repo, audit } = buildDuty();
    repo.enterServicio.mockResolvedValue(false);
    repo.leaveServicio.mockResolvedValue(false);
    await service.setServicio(true, PLAYER, { roles: [] });
    await service.setServicio(false, PLAYER, { roles: [] });
    expect(repo.appendBitacora).not.toHaveBeenCalled();
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('the count is public; the roster with online is for rank 1+', async () => {
    const { service } = buildDuty([
      { uuid: PLAYER, since: FRESH, lastSeenAt: FRESH },
    ]);
    const citizen = await service.getServicio({ roles: [] });
    expect(citizen).toEqual({ count: 1 });
    const anonymous = await service.getServicio(undefined);
    expect(anonymous).not.toHaveProperty('officers');
    const staff = await service.getServicio({ roles: ['WINGULL2_GOBIERNO'] });
    expect(staff.count).toBe(1);
    expect(staff.officers?.[0]).toMatchObject({
      officer: { uuid: PLAYER, username: 'Ash' },
      online: true,
    });
  });
});
