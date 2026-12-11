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
