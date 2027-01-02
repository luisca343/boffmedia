import { PATH_METADATA } from '@nestjs/common/constants';
import { ROTOM_ROLES } from './rotom-roles';
import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '@api/_utils/decorators/public.decorator';
import { IS_OPTIONAL_AUTH_KEY } from '@api/_utils/decorators/optional-auth.decorator';

/**
 * JWT auth guard. Registered as the global `APP_GUARD` (secure-by-default), so
 * it also honours the `@Public()` decorator: a route/controller marked public
 * skips authentication. Also usable per-route via `@UseGuards(JwtAuthGuard)`, but
 * `@Public()` still wins — including a CLASS-level one, which silently turns a
 * route-level `@UseGuards(JwtAuthGuard)` into a no-op. Mark the public GETs
 * individually instead of the controller (see the gobierno controllers).
 *
 * `@OptionalAuth()` routes run passport but never reject: a valid token
 * populates `req.user`, a missing/invalid one leaves it `undefined`.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    // APP_GUARDs also run on non-HTTP external contexts, and Necord routes
    // every Discord event/command through one. There `switchToHttp()` returns
    // the event args, so passport-jwt read `request.headers.authorization` off
    // an array and threw. There is no HTTP request to authenticate here —
    // Discord's own permissions are the boundary. (GlobalThrottlerGuard already
    // bails the same way; this guard was the one that did not.)
    if (context.getType<string>() !== 'http') return true;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    return super.canActivate(context);
  }

  /**
   * For `@OptionalAuth()` routes, don't throw on a missing/invalid token —
   * return the resolved user or `undefined` so the request proceeds anonymously.
   */
  handleRequest<TUser = unknown>(
    err: unknown,
    user: TUser,
    info: unknown,
    context: ExecutionContext,
    status?: unknown,
  ): TUser {
    const isOptional = this.reflector.getAllAndOverride<boolean>(
      IS_OPTIONAL_AUTH_KEY,
      [context.getHandler(), context.getClass()],
    );
    const principal = isOptional
      ? ((user ?? undefined) as TUser)
      : super.handleRequest<TUser>(err, user, info, context, status);
    const roles = (principal as { [ROTOM_ROLES]?: string[] } | undefined)?.[
      ROTOM_ROLES
    ];
    if (!roles?.length) return principal;

    // Use trusted controller metadata, never a client URL or header.
    const path = this.reflector.get<string>(PATH_METADATA, context.getClass());
    return typeof path === 'string' && /^\/?smartrotom(?:\/|$)/.test(path)
      ? { ...principal, roles }
      : principal;
  }
}
