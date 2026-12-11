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
