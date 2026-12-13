import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import type { AuthPrincipal } from '@api/_utils/decorators/current-user.decorator';
import { GOB_RANK_KEY } from './gob-rank.decorator';
import { GOB_NEEDS, GobNeedKey, GobRankLevel, rankOf, rankWhy } from './ranks';

// Runs after JwtAuthGuard. A route without @GobRank passes untouched. Rank is read from the JWT
// roles; the officer's identity is the session's mcUuid, so an account with no linked Minecraft
// account cannot act as staff even when it holds a rank.
@Injectable()
export class GobRankGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const key = this.reflector.getAllAndOverride<GobNeedKey | undefined>(
      GOB_RANK_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!key) return true;

    const req = context.switchToHttp().getRequest<{
      user?: AuthPrincipal;
      gobRank?: GobRankLevel;
    }>();
    const rank = rankOf(req.user?.roles);
    const need = GOB_NEEDS[key];
    if (rank < need) {
      throw new ForbiddenException({
        message: `Rank ${need} required for ${key}`,
        code: ApiErrorCode.RANK_INSUFFICIENT,
        userMessage: rankWhy(need),
      });
    }
    if (!req.user?.mcUuid) {
      throw new ForbiddenException({
        message: 'Staff actions need a linked Minecraft identity',
        code: ApiErrorCode.ACTOR_NOT_SELF,
        userMessage: 'Vincula tu cuenta de Minecraft para actuar como oficial.',
      });
    }
    req.gobRank = rank;
    return true;
  }
}
