import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ForbiddenError } from '@/common/errors/domain-error';
import { ActorContext } from '@api/_utils/auth/actor';
import { EventosService } from './eventos.service';

const PLAYER = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const REACHED = 'reached business logic';

const NO_IDENTITY: ActorContext = { serverAuthed: false };
const SELF: ActorContext = { serverAuthed: false, mcUuid: PLAYER };
const SERVER: ActorContext = { serverAuthed: true };

// The first repository read after the ownership gate throws a sentinel: seeing it
// proves the request got past the gate, without faking the rest of the flow.
function build() {
  const repo = {
    findObra: jest.fn().mockRejectedValue(new Error(REACHED)),
    findEvento: jest.fn().mockRejectedValue(new Error(REACHED)),
  };
  const service = new EventosService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    repo as any,
    { findUsernames: jest.fn() } as any,
    { log: jest.fn() } as any,
    {} as any,
    {} as any,
  );
  return { service, repo };
}

const voto = { voterUuid: PLAYER, diseno: 5, ambicion: 5, fidelidad: 5 };
const captura = { uuid: PLAYER, species: 'Pikachu', level: 10, ivsTotal: 100 };

describe('EventosService — actor without a linked Minecraft account', () => {
  it('voteObra: a session without mcUuid is 403 ACTOR_NOT_SELF', async () => {
    const { service, repo } = build();
    const err = await service
      .voteObra(1, voto as any, NO_IDENTITY)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ForbiddenError);
    expect((err as ForbiddenError).code).toBe(ApiErrorCode.ACTOR_NOT_SELF);
    expect(repo.findObra).not.toHaveBeenCalled();
  });

  it('voteObra: a linked user voting as themselves is allowed', async () => {
    const { service } = build();
    await expect(service.voteObra(1, voto as any, SELF)).rejects.toThrow(
      REACHED,
    );
  });

  it('voteObra: the game server is allowed', async () => {
    const { service } = build();
    await expect(service.voteObra(1, voto as any, SERVER)).rejects.toThrow(
      REACHED,
    );
  });

  it('registerCaptura: a session without mcUuid is 403 ACTOR_NOT_SELF', async () => {
    const { service, repo } = build();
    const err = await service
      .registerCaptura(1, captura as any, NO_IDENTITY)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ForbiddenError);
    expect((err as ForbiddenError).code).toBe(ApiErrorCode.ACTOR_NOT_SELF);
    expect(repo.findEvento).not.toHaveBeenCalled();
  });

  it('registerCaptura: a linked user registering their own capture is allowed', async () => {
    const { service } = build();
    await expect(
      service.registerCaptura(1, captura as any, SELF),
    ).rejects.toThrow(REACHED);
  });

  it('registerCaptura: the game server is allowed', async () => {
    const { service } = build();
    await expect(
      service.registerCaptura(1, captura as any, SERVER),
    ).rejects.toThrow(REACHED);
  });
});

// ---- Vote window and own-town rule ----

const HOUR = 60 * 60 * 1000;

function buildVote(evento: Record<string, unknown>, ownedTowns: string[] = []) {
  const repo = {
    findObra: jest.fn().mockResolvedValue({
      id: 1,
      eventoId: 5,
      town: 'Ciudad Azul',
      buildName: 'Torre',
    }),
    findEvento: jest.fn().mockResolvedValue({
      code: 'EVT-1',
      type: 'construccion',
      status: 'live',
      ratingOpensAt: null,
      ratingClosesAt: null,
      ...evento,
    }),
    voteObra: jest.fn().mockResolvedValue(undefined),
  };
  const wingull = {
    getPlayersOwnedRegions: jest
      .fn()
      .mockResolvedValue(ownedTowns.map((t) => ({ regionId: t }))),
  };
  const urbanismo = {
    findParcelaByRegion: jest.fn().mockImplementation(async (r: string) => ({
      town: r,
    })),
  };
  const service = new EventosService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    repo as any,
    { findUsernames: jest.fn().mockResolvedValue(new Map()) } as any,
    { log: jest.fn() } as any,
    wingull as any,
    urbanismo as any,
  );
  // The success path ends in getObra, which is not under test.
  jest.spyOn(service, 'getObra').mockResolvedValue({ id: 1 } as any);
  return { service, repo };
}

describe('EventosService.voteObra — window and own town', () => {
  const now = () => Date.now();

  it('before ratingOpensAt is 400 and records nothing', async () => {
    const { service, repo } = buildVote({
      ratingOpensAt: new Date(now() + HOUR),
      ratingClosesAt: new Date(now() + 2 * HOUR),
    });
    const err = await service.voteObra(1, voto as any, SELF).catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(repo.voteObra).not.toHaveBeenCalled();
  });

  it('after ratingClosesAt is 400', async () => {
    const { service, repo } = buildVote({
      ratingOpensAt: new Date(now() - 2 * HOUR),
      ratingClosesAt: new Date(now() - HOUR),
    });
    const err = await service.voteObra(1, voto as any, SELF).catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(repo.voteObra).not.toHaveBeenCalled();
  });

  it('an event whose valoración was never opened (no times) is 400', async () => {
    const { service } = buildVote({});
    const err = await service.voteObra(1, voto as any, SELF).catch((e) => e);
    expect(err.getStatus()).toBe(400);
  });

  it('a closed event is 400 even inside the window', async () => {
    const { service } = buildVote({
      status: 'closed',
      ratingOpensAt: new Date(now() - HOUR),
      ratingClosesAt: new Date(now() + HOUR),
    });
    const err = await service.voteObra(1, voto as any, SELF).catch((e) => e);
    expect(err.getStatus()).toBe(400);
  });

  it('inside the window a voter from the obra town is 403', async () => {
    const { service, repo } = buildVote(
      {
        ratingOpensAt: new Date(now() - HOUR),
        ratingClosesAt: new Date(now() + HOUR),
      },
      ['ciudad-azul'],
    );
    const err = await service.voteObra(1, voto as any, SELF).catch((e) => e);
    expect(err.getStatus()).toBe(403);
    expect(repo.voteObra).not.toHaveBeenCalled();
  });

  it('inside the window a voter from another town votes', async () => {
    const { service, repo } = buildVote(
      {
        ratingOpensAt: new Date(now() - HOUR),
        ratingClosesAt: new Date(now() + HOUR),
      },
      ['otro-pueblo'],
    );
    await service.voteObra(1, voto as any, SELF);
    expect(repo.voteObra).toHaveBeenCalledWith(1, PLAYER, 5, 5, 5);
  });
});
