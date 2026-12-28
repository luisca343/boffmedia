import { ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ForbiddenError } from '@/common/errors/domain-error';
import { USER_ROLES } from './roles.constants';

/**
 * Who is performing a money/admin action, as resolved by GameOrUserAuthGuard.
 * `serverAuthed` = the trusted game server (ownership checks skipped).
 * Otherwise `mcUuid` identifies the signed-in user; when it is present,
 * ownership MUST be enforced.
 */
export interface ActorContext {
  serverAuthed: boolean;
  mcUuid?: string;
}

export function resolveActor(
  req: Request & { serverAuthed?: boolean; user?: { mcUuid?: string } },
): ActorContext {
  if (req.serverAuthed) return { serverAuthed: true };
  return { serverAuthed: false, mcUuid: req.user?.mcUuid };
}

// The trusted server carries no identity, so there is nothing to compare against
// and ownership cannot be enforced on it.
export function assertActsAsSelf(claimed: string, actor?: ActorContext): void {
  if (!actor || actor.serverAuthed || !actor.mcUuid) return;
  if (claimed !== actor.mcUuid) {
    throw new ForbiddenException({
      message: 'Actor may only act on their own behalf',
      code: ApiErrorCode.ACTOR_NOT_SELF,
      userMessage: 'No puedes actuar en nombre de otro jugador.',
    });
  }
}

// For routes that serve one player's data to the trusted game server or to that
// same player and nobody else. Stricter than `assertActsAsSelf`, which lets a JWT
// with no linked mcUuid through (it has no identity to compare): here such a
// caller has no claim on any player's data, so it is refused.
export function assertSelfOrServer(
  claimedUuid: string,
  actor?: ActorContext,
): void {
  if (actor?.serverAuthed) return;
  if (actor?.mcUuid && actor.mcUuid === claimedUuid) return;
  throw new ForbiddenException({
    message: 'Only the game server or the player themself may read this',
    code: ApiErrorCode.ACTOR_NOT_SELF,
    userMessage: 'No puedes consultar los datos de otro jugador.',
  });
}

// For bodies whose actor uuid is optional: a signed-in caller may omit it and is
// then resolved to their own uuid, never to somebody else's.
export function actingUuid(
  claimed: string | undefined,
  actor?: ActorContext,
): string | undefined {
  if (!actor || actor.serverAuthed || !actor.mcUuid) return claimed;
  if (claimed) assertActsAsSelf(claimed, actor);
  return actor.mcUuid;
}

// The strict gate for anything that writes on a player's behalf: the trusted game
// server, or a signed-in user with a linked mcUuid. A website session with no
// linked Minecraft account (and a missing actor) is refused, because the lax
// helpers above have no identity to compare and would let any claimed uuid through.
export function assertActorHasIdentity(actor?: ActorContext): void {
  if (actor?.serverAuthed || actor?.mcUuid) return;
  throw new ForbiddenError(
    ApiErrorCode.ACTOR_NOT_SELF,
    'A session with no linked Minecraft identity cannot act on a player',
  );
}

// `assertActsAsSelf` that fails closed: same result for the server and for a
// user with an mcUuid, 403 for a session without one.
export function assertActsAsSelfStrict(
  claimed: string,
  actor?: ActorContext,
): void {
  assertActorHasIdentity(actor);
  assertActsAsSelf(claimed, actor);
}

// `actingUuid` that fails closed: same result for the server and for a user with
// an mcUuid, 403 for a session without one.
export function actingUuidStrict(
  claimed: string | undefined,
  actor?: ActorContext,
): string | undefined {
  assertActorHasIdentity(actor);
  return actingUuid(claimed, actor);
}

/**
 * Which player a route acts on when the request body is allowed to name someone
 * other than the caller.
 *
 * `CurrentMcUuid` deliberately refuses to read an owner out of the body, and that
 * stays the rule: this helper is the single, explicit exception, and it only lets
 * an admin through. Anyone else naming another uuid is rejected rather than
 * silently redirected to their own rows — a silent fallback is what let the
 * Gobierno "Apps de jugador" screen edit the admin's own dock while showing
 * another player's name.
 */
export function adminTargetUuid(
  principal: { roles?: string[]; mcUuid?: string } | undefined,
  requested: string | undefined,
): string {
  const self = principal?.mcUuid;
  if (!self) {
    throw new ForbiddenException(
      'Esta cuenta no tiene una identidad de Minecraft vinculada',
    );
  }
  if (!requested || requested === self) return self;

  const roles = principal?.roles ?? [];
  const isAdmin =
    roles.includes(USER_ROLES.WINGULL2_ADMIN) ||
    roles.includes(USER_ROLES.BOFF_ADMIN);
  if (!isAdmin) {
    throw new ForbiddenException({
      message: 'Only an admin may act on another player',
      code: ApiErrorCode.ACTOR_NOT_SELF,
      userMessage: 'No puedes actuar en nombre de otro jugador.',
    });
  }
  return requested;
}
