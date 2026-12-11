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
