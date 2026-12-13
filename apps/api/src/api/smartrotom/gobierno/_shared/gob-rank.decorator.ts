import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { GobNeedKey, GobRankLevel } from './ranks';

export const GOB_RANK_KEY = 'gobRank';

// The action a route performs, as a key of GOB_NEEDS. GobRankGuard refuses callers below that
// action's minimum rank before the handler runs. Set it per route, never on a class.
export const GobRank = (key: GobNeedKey) => SetMetadata(GOB_RANK_KEY, key);

// The caller's rank (0-3) as GobRankGuard resolved it, for checks inside a service that depend
// on more than the route's minimum (closing an expediente needs cerrarCaso, not expediente).
export const CurrentGobRank = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): GobRankLevel =>
    ctx.switchToHttp().getRequest<{ gobRank?: GobRankLevel }>().gobRank ?? 0,
);
