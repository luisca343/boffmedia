import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ForbiddenError } from '@/common/errors/domain-error';
import { ActorContext } from '@api/_utils/auth/actor';
import { UrbanismoService } from './urbanismo.service';

const PLAYER = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const REACHED = 'reached business logic';

const NO_IDENTITY: ActorContext = { serverAuthed: false };
const SELF: ActorContext = { serverAuthed: false, mcUuid: PLAYER };
const SERVER: ActorContext = { serverAuthed: true };

// The first repository read after the ownership gate throws a sentinel: seeing it
// proves the request got past the gate, without faking the rest of the flow.
function build() {
  const repo = {
    findSubasta: jest.fn().mockRejectedValue(new Error(REACHED)),
  };
  const service = new UrbanismoService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    repo as any,
    {} as any,
    { findUsernames: jest.fn() } as any,
    { log: jest.fn() } as any,
    {} as any,
    {} as any,
    { notify: jest.fn() } as any,
  );
  return { service, repo };
}

const puja = { uuid: PLAYER, amount: 5000 };

describe('UrbanismoService.placeBid — actor identity', () => {
  it('a session without mcUuid is 403 ACTOR_NOT_SELF', async () => {
    const { service, repo } = build();
    const err = await service
      .placeBid(1, puja as any, NO_IDENTITY)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ForbiddenError);
    expect((err as ForbiddenError).code).toBe(ApiErrorCode.ACTOR_NOT_SELF);
    expect(repo.findSubasta).not.toHaveBeenCalled();
  });

  it('a linked user bidding as themselves is allowed', async () => {
    const { service } = build();
    await expect(service.placeBid(1, puja as any, SELF)).rejects.toThrow(
      REACHED,
    );
  });

  it('the game server is allowed', async () => {
    const { service } = build();
    await expect(service.placeBid(1, puja as any, SERVER)).rejects.toThrow(
      REACHED,
    );
  });
});

// ---- Bid rules ----

const LEADER = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';

function buildBid(subasta: Record<string, unknown>, balance: number) {
  const repo = {
    findSubasta: jest.fn().mockResolvedValue({
      id: 1,
      code: 'SUB-1',
      status: 'live',
      startBid: 1000,
      currentBid: 0,
      bidderUuid: null,
      ...subasta,
    }),
    placeBid: jest.fn().mockResolvedValue({
      id: 1,
      code: 'SUB-1',
      status: 'live',
      bids: 1,
      startBid: 1000,
      currentBid: 5000,
    }),
    listPujas: jest.fn().mockResolvedValue([]),
  };
  const treasury = { playerBalance: jest.fn().mockResolvedValue(balance) };
  const service = new UrbanismoService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    repo as any,
    {} as any,
    { findUsernames: jest.fn().mockResolvedValue(new Map()) } as any,
    { log: jest.fn() } as any,
    treasury as any,
    {} as any,
    { notify: jest.fn() } as any,
  );
  return { service, repo, treasury };
}

describe('UrbanismoService.placeBid — rules', () => {
  it('a first bid below the start price is 400 and records nothing', async () => {
    const { service, repo } = buildBid({}, 10000);
    const err = await service
      .placeBid(1, { uuid: PLAYER, amount: 999 } as any, SELF)
      .catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(repo.placeBid).not.toHaveBeenCalled();
  });

  it('a later bid under current + 200 is 400', async () => {
    const { service, repo } = buildBid(
      { currentBid: 2000, bidderUuid: LEADER },
      10000,
    );
    const err = await service
      .placeBid(1, { uuid: PLAYER, amount: 2199 } as any, SELF)
      .catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(repo.placeBid).not.toHaveBeenCalled();
  });

  it('exactly current + 200 is accepted', async () => {
    const { service, repo } = buildBid(
      { currentBid: 2000, bidderUuid: LEADER },
      10000,
    );
    await service.placeBid(1, { uuid: PLAYER, amount: 2200 } as any, SELF);
    expect(repo.placeBid).toHaveBeenCalledWith(
      1,
      PLAYER,
      2200,
      expect.any(Date),
    );
  });

  it('a bid refused by the UPDATE because another bid got there first says the new minimum', async () => {
    const { service, repo } = buildBid({}, 10000);
    repo.placeBid.mockResolvedValue(null);
    repo.findSubasta
      .mockResolvedValueOnce({
        id: 1,
        code: 'SUB-1',
        status: 'live',
        startBid: 1000,
        currentBid: 0,
        bidderUuid: null,
      })
      .mockResolvedValueOnce({
        id: 1,
        code: 'SUB-1',
        status: 'live',
        startBid: 1000,
        currentBid: 3000,
        bidderUuid: LEADER,
        endsAt: new Date(Date.now() + 3600_000),
      });
    const err = await service
      .placeBid(1, { uuid: PLAYER, amount: 2500 } as any, SELF)
      .catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(err.getResponse().userMessage).toContain('3200');
  });

  it('a bid over the balance is 400 BANK_INSUFFICIENT_FUNDS with the missing amount', async () => {
    const { service, repo } = buildBid({}, 1200);
    const err = await service
      .placeBid(1, { uuid: PLAYER, amount: 2000 } as any, SELF)
      .catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(err.getResponse().code).toBe(ApiErrorCode.BANK_INSUFFICIENT_FUNDS);
    expect(err.getResponse().userMessage).toContain('800');
    expect(repo.placeBid).not.toHaveBeenCalled();
  });

  it('the current leader cannot outbid themselves', async () => {
    const { service, repo } = buildBid(
      { currentBid: 2000, bidderUuid: PLAYER },
      10000,
    );
    const err = await service
      .placeBid(1, { uuid: PLAYER, amount: 5000 } as any, SELF)
      .catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(repo.placeBid).not.toHaveBeenCalled();
  });
});

// ---- Plot owner changes (titular) and convoke rules ----

const OFFICER = 'cccccccc-3333-4333-8333-cccccccccccc';
const NEW_OWNER = 'dddddddd-4444-4444-8444-dddddddddddd';
const REGION = 'pueblo_mizu__parcela_1';

function buildTitular(
  opts: {
    status?: string | null;
    owner?: string;
    live?: boolean;
    gameDown?: boolean;
    known?: boolean;
  } = {},
) {
  const meta =
    opts.status === null
      ? null
      : {
          id: 1,
          regionId: REGION,
          town: 'pueblo_mizu',
          number: 1,
          zonaId: null,
          status: opts.status ?? 'ocupada',
          taxAmount: 0,
          taxDueAt: null,
          notes: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
  const repo = {
    findParcelaByRegion: jest.fn().mockResolvedValue(meta),
    findLiveSubastaByRegion: jest
      .fn()
      .mockResolvedValue(opts.live ? { id: 8, regionId: REGION } : null),
    latestHistorial: jest.fn().mockResolvedValue(null),
    insertHistorial: jest.fn().mockResolvedValue(1),
    upsertParcela: jest.fn().mockResolvedValue({}),
    createSubasta: jest.fn().mockResolvedValue({ id: 9, code: 'SUB-9' }),
  };
  const wingull = {
    getAllPlots: jest.fn().mockResolvedValue([
      {
        regionId: REGION,
        type: 'parcela',
        ownerUuid: opts.owner ?? PLAYER,
      },
    ]),
    setPlotOwner: opts.gameDown
      ? jest.fn().mockRejectedValue(new Error('ECONNREFUSED'))
      : jest.fn().mockResolvedValue({ changed: true }),
  };
  const audit = { log: jest.fn() };
  const notices = { notify: jest.fn() };
  const names = new Map<string, string>();
  if (opts.known !== false) names.set(NEW_OWNER, 'Nuevo');
  const service = new UrbanismoService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    repo as any,
    wingull as any,
    { findUsernames: jest.fn().mockResolvedValue(names) } as any,
    audit as any,
    {} as any,
    {} as any,
    notices as any,
  );
  return { service, repo, wingull, audit, notices };
}

function recordedNothing(t: ReturnType<typeof buildTitular>) {
  expect(t.repo.insertHistorial).not.toHaveBeenCalled();
  expect(t.repo.upsertParcela).not.toHaveBeenCalled();
  expect(t.audit.log).not.toHaveBeenCalled();
  expect(t.notices.notify).not.toHaveBeenCalled();
}

describe('UrbanismoService.changeTitular', () => {
  it.each([
    ['reassign', { ownerUuid: NEW_OWNER }],
    ['free', {}],
    ['seize', { reason: 'Obra abandonada durante semanas' }],
  ])(
    '%s with the game down is 503 and records nothing',
    async (action, extra) => {
      const t = buildTitular({ gameDown: true });
      const err = await t.service
        .changeTitular(REGION, { action, ...extra } as any, OFFICER)
        .catch((e) => e);
      expect(err.getStatus()).toBe(503);
      expect(err.getResponse().userMessage).toContain('El juego no responde');
      recordedNothing(t);
    },
  );

  it('reassign sets the game owner first, then writes history, status, audit and notices both players', async () => {
    const t = buildTitular();
    await t.service.changeTitular(
      REGION,
      { action: 'reassign', ownerUuid: NEW_OWNER, reason: 'Traspaso' } as any,
      OFFICER,
    );
    expect(t.wingull.setPlotOwner).toHaveBeenCalledWith(
      REGION,
      NEW_OWNER,
      'grant',
      0,
    );
    expect(t.wingull.setPlotOwner.mock.invocationCallOrder[0]).toBeLessThan(
      t.repo.insertHistorial.mock.invocationCallOrder[0],
    );
    expect(t.repo.insertHistorial).toHaveBeenCalledWith(
      expect.objectContaining({
        previousOwnerUuid: PLAYER,
        newOwnerUuid: NEW_OWNER,
        reason: 'Traspaso',
      }),
    );
    expect(t.repo.upsertParcela).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'ocupada' }),
    );
    expect(t.audit.log).toHaveBeenCalled();
    expect(t.notices.notify).toHaveBeenCalledTimes(2);
  });

  it('free revokes the owner and leaves the plot vacante', async () => {
    const t = buildTitular();
    await t.service.changeTitular(REGION, { action: 'free' } as any, OFFICER);
    expect(t.wingull.setPlotOwner).toHaveBeenCalledWith(
      REGION,
      null,
      'revoke',
      0,
    );
    expect(t.repo.upsertParcela).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'vacante' }),
    );
  });

  it('seize keeps the written reason as the history reason and marks the plot embargada', async () => {
    const t = buildTitular();
    await t.service.changeTitular(
      REGION,
      { action: 'seize', reason: '  Obra abandonada durante semanas ' } as any,
      OFFICER,
    );
    expect(t.repo.insertHistorial).toHaveBeenCalledWith(
      expect.objectContaining({
        newOwnerUuid: null,
        reason: 'Obra abandonada durante semanas',
      }),
    );
    expect(t.repo.upsertParcela).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'embargada' }),
    );
  });

  it('a seizure reason under 10 characters is 400 before the game is called', async () => {
    const t = buildTitular();
    const err = await t.service
      .changeTitular(
        REGION,
        { action: 'seize', reason: 'corto' } as any,
        OFFICER,
      )
      .catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(t.wingull.setPlotOwner).not.toHaveBeenCalled();
    recordedNothing(t);
  });

  it('an already seized plot cannot be seized again', async () => {
    const t = buildTitular({ status: 'embargada' });
    const err = await t.service
      .changeTitular(
        REGION,
        { action: 'seize', reason: 'Motivo suficientemente largo' } as any,
        OFFICER,
      )
      .catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(err.getResponse().userMessage).toContain('Ya está embargada');
    expect(t.wingull.setPlotOwner).not.toHaveBeenCalled();
  });

  it.each(['reassign', 'free', 'seize'])(
    '%s on a plot in auction is refused and calls nothing',
    async (action) => {
      const t = buildTitular({ status: 'subasta', live: true });
      const err = await t.service
        .changeTitular(
          REGION,
          {
            action,
            ownerUuid: NEW_OWNER,
            reason: 'Motivo suficientemente largo',
          } as any,
          OFFICER,
        )
        .catch((e) => e);
      expect(err.getStatus()).toBe(400);
      expect(err.getResponse().userMessage).toContain('subasta');
      expect(t.wingull.setPlotOwner).not.toHaveBeenCalled();
      recordedNothing(t);
    },
  );

  it('a live auction refuses even when the stored status is stale', async () => {
    const t = buildTitular({ status: 'ocupada', live: true });
    const err = await t.service
      .changeTitular(REGION, { action: 'free' } as any, OFFICER)
      .catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(t.wingull.setPlotOwner).not.toHaveBeenCalled();
  });

  it('reassign needs a known player who is not already the owner', async () => {
    for (const [dto, opts] of [
      [{ action: 'reassign' }, {}],
      [{ action: 'reassign', ownerUuid: PLAYER }, {}],
      [{ action: 'reassign', ownerUuid: NEW_OWNER }, { known: false }],
    ] as const) {
      const t = buildTitular(opts);
      const err = await t.service
        .changeTitular(REGION, dto as any, OFFICER)
        .catch((e) => e);
      expect(err.getStatus()).toBe(400);
      expect(t.wingull.setPlotOwner).not.toHaveBeenCalled();
    }
  });
});

describe('UrbanismoService.createSubasta — convoke rules', () => {
  const dto = {
    regionId: REGION,
    town: 'pueblo_mizu',
    number: 1,
    startBid: 1000,
    endsAt: new Date(Date.now() + 86_400_000).toISOString(),
  };

  it.each(['ocupada', 'subasta'])(
    'a plot that is %s is refused',
    async (status) => {
      const t = buildTitular({ status });
      const err = await t.service
        .createSubasta(dto as any, OFFICER)
        .catch((e) => e);
      expect(err.getStatus()).toBe(400);
      expect(t.repo.createSubasta).not.toHaveBeenCalled();
    },
  );

  it('a plot with a live auction is refused', async () => {
    const t = buildTitular({ status: 'vacante', live: true });
    const err = await t.service
      .createSubasta(dto as any, OFFICER)
      .catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(t.repo.createSubasta).not.toHaveBeenCalled();
  });

  it.each(['vacante', 'embargada'])(
    'a %s plot goes to auction',
    async (status) => {
      const t = buildTitular({ status });
      await t.service.createSubasta(dto as any, OFFICER).catch(() => undefined);
      expect(t.repo.createSubasta).toHaveBeenCalled();
      expect(t.repo.upsertParcela).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'subasta' }),
      );
    },
  );
});
