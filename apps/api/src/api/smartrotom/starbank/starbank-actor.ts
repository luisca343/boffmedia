import { ForbiddenException } from '@nestjs/common';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import type { ActorContext } from '@api/_utils/auth/actor';

/**
 * Client Idempotency-Keys are 8-64 chars of [A-Za-z0-9_-]. The `:` that the server's own keys
 * carry (`archive:<id>`, `request:<id>`) is outside that alphabet, so a client can never collide
 * with, or poison, a server-internal key.
 */
export function isClientIdempotencyKey(key: string): boolean {
  return /^[A-Za-z0-9_-]{8,64}$/.test(key);
}

/**
 * Starbank money writes on the shared guard (GameOrUserAuthGuard): the trusted game server passes;
 * a user must carry a linked Minecraft uuid. A session without one has no claim on any account,
 * so it is refused instead of skipping the ownership checks.
 */
export function requireStarbankActor(actor?: ActorContext): void {
  if (actor?.serverAuthed) return;
  if (actor?.mcUuid) return;
  throw new ForbiddenException({
    message: 'This session has no linked Minecraft account',
    code: ApiErrorCode.BANK_MC_ACCOUNT_REQUIRED,
    userMessage: 'Vincula tu cuenta de Minecraft para usar Starbank.',
  });
}
