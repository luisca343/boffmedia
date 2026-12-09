import { ForbiddenException } from '@nestjs/common';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { assertSelfOrServer } from './actor';

const PLAYER_A = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const PLAYER_B = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';

describe('assertSelfOrServer', () => {
  it('lets the trusted server read any player', () => {
    expect(() =>
      assertSelfOrServer(PLAYER_B, { serverAuthed: true }),
    ).not.toThrow();
  });

  it('lets a JWT read its own uuid', () => {
    expect(() =>
      assertSelfOrServer(PLAYER_A, { serverAuthed: false, mcUuid: PLAYER_A }),
    ).not.toThrow();
  });

  it('refuses a JWT naming another player with 403', () => {
    let error: unknown;
    try {
      assertSelfOrServer(PLAYER_B, { serverAuthed: false, mcUuid: PLAYER_A });
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(ForbiddenException);
    expect((error as ForbiddenException).getResponse()).toMatchObject({
      code: ApiErrorCode.ACTOR_NOT_SELF,
    });
  });

  it('refuses a JWT without a linked mcUuid with 403', () => {
    expect(() => assertSelfOrServer(PLAYER_A, { serverAuthed: false })).toThrow(
      ForbiddenException,
    );
  });

  it('refuses a missing actor', () => {
    expect(() => assertSelfOrServer(PLAYER_A, undefined)).toThrow(
      ForbiddenException,
    );
  });
});
