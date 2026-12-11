import { ForbiddenException } from '@nestjs/common';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ForbiddenError } from '@/common/errors/domain-error';
import {
  actingUuidStrict,
  assertActorHasIdentity,
  assertActsAsSelfStrict,
  assertSelfOrServer,
} from './actor';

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

// A website session with no linked Minecraft account carries no mcUuid. The lax
// helpers wave it through; the strict ones must refuse it.
const NO_IDENTITY = { serverAuthed: false };
const SERVER = { serverAuthed: true };
const SELF_A = { serverAuthed: false, mcUuid: PLAYER_A };

function expectNoIdentity(fn: () => unknown): void {
  let error: unknown;
  try {
    fn();
  } catch (e) {
    error = e;
  }
  expect(error).toBeInstanceOf(ForbiddenError);
  expect((error as ForbiddenError).statusCode).toBe(403);
  expect((error as ForbiddenError).code).toBe(ApiErrorCode.ACTOR_NOT_SELF);
}

describe('assertActorHasIdentity', () => {
  it('refuses a session without mcUuid and a missing actor', () => {
    expectNoIdentity(() => assertActorHasIdentity(NO_IDENTITY));
    expectNoIdentity(() => assertActorHasIdentity(undefined));
  });

  it('lets the server and a linked user through', () => {
    expect(() => assertActorHasIdentity(SERVER)).not.toThrow();
    expect(() => assertActorHasIdentity(SELF_A)).not.toThrow();
  });
});

describe('assertActsAsSelfStrict', () => {
  it('refuses a session without mcUuid with 403', () => {
    expectNoIdentity(() => assertActsAsSelfStrict(PLAYER_B, NO_IDENTITY));
  });

  it('lets a linked user act on their own uuid', () => {
    expect(() => assertActsAsSelfStrict(PLAYER_A, SELF_A)).not.toThrow();
  });

  it('still refuses a linked user naming another player', () => {
    expect(() => assertActsAsSelfStrict(PLAYER_B, SELF_A)).toThrow(
      ForbiddenException,
    );
  });

  it('lets the trusted server act on any player', () => {
    expect(() => assertActsAsSelfStrict(PLAYER_B, SERVER)).not.toThrow();
  });
});

describe('actingUuidStrict', () => {
  it('refuses a session without mcUuid, with or without a claimed uuid', () => {
    expectNoIdentity(() => actingUuidStrict(PLAYER_B, NO_IDENTITY));
    expectNoIdentity(() => actingUuidStrict(undefined, NO_IDENTITY));
  });

  it('resolves a linked user to their own uuid', () => {
    expect(actingUuidStrict(undefined, SELF_A)).toBe(PLAYER_A);
    expect(actingUuidStrict(PLAYER_A, SELF_A)).toBe(PLAYER_A);
  });

  it('passes the claimed uuid through for the trusted server', () => {
    expect(actingUuidStrict(PLAYER_B, SERVER)).toBe(PLAYER_B);
  });
});
