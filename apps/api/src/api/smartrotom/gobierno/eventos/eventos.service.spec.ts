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

describe('EventosService — weights, closing and winner', () => {
  const OFFICER = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
  const base = {
    id: 7,
    code: 'EVT-1',
    type: 'construccion',
    status: 'live',
    ratingOpensAt: null,
    ratingClosesAt: null,
    createdByUuid: OFFICER,
    weights: null,
  };

  function make(evento: Record<string, unknown>) {
    const repo = {
      findEvento: jest.fn().mockResolvedValue(evento),
      updateEvento: jest.fn().mockResolvedValue(evento),
      listObras: jest.fn().mockResolvedValue({ items: [], total: 0 }),
      getVoteAggregates: jest.fn().mockResolvedValue(new Map()),
    };
    const audit = { log: jest.fn() };
    const service = new EventosService(
      { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
      repo as any,
      { findUsernames: jest.fn().mockResolvedValue(new Map()) } as any,
      audit as any,
      {} as any,
      {} as any,
    );
    return { service, repo, audit };
  }

  const w = (o: Partial<Record<string, number>> = {}) => ({
    tamano: 10,
    ivs: 25,
    shiny: 25,
    nivel: 20,
    especie: 20,
    ...o,
  });

  it('refuses weights that do not sum 100 and shows the sum', async () => {
    const { service, repo } = make({ ...base, type: 'caza' });
    const err = await service
      .updateEvento(7, { weights: w({ ivs: 30 }) } as any, OFFICER)
      .catch((e: any) => e);
    expect(err.getStatus()).toBe(400);
    expect(err.getResponse().userMessage).toContain('105');
    expect(repo.updateEvento).not.toHaveBeenCalled();
  });

  it('accepts weights that sum 100 and audits the change', async () => {
    const { service, repo, audit } = make({ ...base, type: 'caza' });
    await service.updateEvento(7, { weights: w() } as any, OFFICER);
    expect(repo.updateEvento).toHaveBeenCalled();
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'update', dep: 'eventos' }),
    );
  });

  it('refuses reopening or editing a closed event', async () => {
    const { service, repo } = make({ ...base, status: 'closed' });
    const err = await service
      .updateEvento(7, { status: 'live' } as any, OFFICER)
      .catch((e: any) => e);
    expect(err.getStatus()).toBe(409);
    expect(repo.updateEvento).not.toHaveBeenCalled();
  });

  it('refuses a rating window that closes before it opens', async () => {
    const { service } = make(base);
    const err = await service
      .updateEvento(
        7,
        {
          ratingOpensAt: '2026-12-10T10:00:00Z',
          ratingClosesAt: '2026-12-09T10:00:00Z',
        } as any,
        OFFICER,
      )
      .catch((e: any) => e);
    expect(err.getStatus()).toBe(400);
  });

  it('closing a construccion stores the best-scored town as winner', async () => {
    const { service, repo, audit } = make(base);
    repo.listObras.mockResolvedValue({
      items: [
        { id: 1, town: 'mizu' },
        { id: 2, town: 'kanto' },
        { id: 3, town: 'kanto' },
        { id: 4, town: 'sin_votos' },
      ],
      total: 4,
    });
    const agg = (d: number, a: number, f: number, votes: number) => ({
      diseno: d,
      ambicion: a,
      fidelidad: f,
      votes,
    });
    repo.getVoteAggregates.mockResolvedValue(
      new Map([
        [1, agg(8, 8, 8, 5)], // mizu 8
        [2, agg(9, 9, 9, 3)], // kanto 9 and 5 -> 7
        [3, agg(5, 5, 5, 3)],
      ]),
    );
    await service.updateEvento(7, { status: 'closed' } as any, OFFICER);
    expect(repo.updateEvento).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ status: 'closed', winnerTown: 'mizu' }),
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'close',
        target: expect.stringContaining('mizu'),
      }),
    );
  });

  it('closing with no votes leaves the winner unset', async () => {
    const { service, repo } = make(base);
    await service.updateEvento(7, { status: 'closed' } as any, OFFICER);
    expect(repo.updateEvento.mock.calls[0][1].winnerTown).toBeUndefined();
  });
});

// ---- Best capture kept; closed events are final for obras and species ----

describe('EventosService — best capture and closed events', () => {
  const OFFICER = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
  const row = (score: number) => ({
    id: 1,
    eventoId: 7,
    uuid: PLAYER,
    species: 'Pikachu',
    level: 10,
    ivsTotal: 100,
    shiny: 0,
    size: null,
    score,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  function make(evento: Record<string, unknown>, stored: unknown = null) {
    const repo = {
      findEvento: jest.fn().mockResolvedValue({
        id: 7,
        code: 'EVT-7',
        type: 'caza',
        status: 'live',
        weights: { nivel: 1, ivs: 1, tamano: 0, shiny: 0, especie: 0 },
        ...evento,
      }),
      findEspeciesByEvento: jest.fn().mockResolvedValue([]),
      findCaptura: jest.fn().mockResolvedValue(stored),
      upsertCaptura: jest.fn().mockResolvedValue(row(999)),
      createObra: jest.fn(),
      createEspecie: jest.fn(),
      findEspecie: jest
        .fn()
        .mockResolvedValue({ id: 3, eventoId: 7, name: 'X' }),
      deleteEspecie: jest.fn(),
    };
    const service = new EventosService(
      { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
      repo as any,
      { findUsernames: jest.fn().mockResolvedValue(new Map()) } as any,
      { log: jest.fn() } as any,
      {} as any,
      {} as any,
    );
    return { service, repo };
  }

  // score = level * 1 + ivsTotal * 1 with the weights above
  const send = (level: number, ivsTotal: number) => ({
    uuid: PLAYER,
    species: 'Pikachu',
    level,
    ivsTotal,
  });

  it('a higher capture replaces the stored one', async () => {
    const { service, repo } = make({}, row(110));
    await service.registerCaptura(7, send(20, 100) as any, SELF);
    expect(repo.upsertCaptura).toHaveBeenCalledWith(
      7,
      PLAYER,
      expect.objectContaining({ score: 120 }),
    );
  });

  it('a lower capture keeps the stored one and writes nothing', async () => {
    const { service, repo } = make({}, row(110));
    const res = await service.registerCaptura(7, send(5, 100) as any, SELF);
    expect(repo.upsertCaptura).not.toHaveBeenCalled();
    expect(res.score).toBe(110);
  });

  it('an equal capture keeps the stored one', async () => {
    const { service, repo } = make({}, row(110));
    const res = await service.registerCaptura(7, send(10, 100) as any, SELF);
    expect(repo.upsertCaptura).not.toHaveBeenCalled();
    expect(res.score).toBe(110);
  });

  it('a first capture is stored', async () => {
    const { service, repo } = make({}, null);
    await service.registerCaptura(7, send(10, 100) as any, SELF);
    expect(repo.upsertCaptura).toHaveBeenCalled();
  });

  it('createObra on a closed event is 409', async () => {
    const { service, repo } = make({ type: 'construccion', status: 'closed' });
    const err = await service
      .createObra(7, { town: 't', buildName: 'b' } as any, OFFICER)
      .catch((e: any) => e);
    expect(err.getStatus()).toBe(409);
    expect(repo.createObra).not.toHaveBeenCalled();
  });

  it('createEspecie on a closed event is 409', async () => {
    const { service, repo } = make({ status: 'closed' });
    const err = await service
      .createEspecie(7, { name: 'a', rarity: 'b' } as any, OFFICER)
      .catch((e: any) => e);
    expect(err.getStatus()).toBe(409);
    expect(repo.createEspecie).not.toHaveBeenCalled();
  });

  it('deleteEspecie on a closed event is 409', async () => {
    const { service, repo } = make({ status: 'closed' });
    const err = await service.deleteEspecie(3, OFFICER).catch((e: any) => e);
    expect(err.getStatus()).toBe(409);
    expect(repo.deleteEspecie).not.toHaveBeenCalled();
  });
});
