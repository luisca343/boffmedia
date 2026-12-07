import { Injectable } from '@nestjs/common';
import { MediaHistoryRepository } from '../repositories/media-history.repository';
import {
  MEDIA_CACHE_MAX_KEYS,
  MEDIA_RANKING,
  MEDIA_TTL_MS,
} from '../media.constants';
import { TtlCache } from '../_utils/ttl-cache';
import { WeeklyRankingDto } from '../dto/ranking.dto';

/**
 * Weekly ranking of YouTube videos (A-11). The privacy thresholds are enforced
 * here and in the query: an item needs two distinct players, and the rail only
 * exists from three items. Order only, never counts (OA-3).
 */
@Injectable()
export class RankingService {
  private readonly cache = new TtlCache<WeeklyRankingDto>(
    MEDIA_CACHE_MAX_KEYS,
    MEDIA_TTL_MS.staleOnError,
  );

  constructor(private readonly history: MediaHistoryRepository) {}

  week(): Promise<WeeklyRankingDto> {
    return this.cache.getOrLoad('week', MEDIA_TTL_MS.ranking, () =>
      this.load(),
    );
  }

  private async load(): Promise<WeeklyRankingDto> {
    const rows = await this.history.weeklyRanking({
      windowDays: MEDIA_RANKING.windowDays,
      minViewers: MEDIA_RANKING.minViewers,
      limit: MEDIA_RANKING.size,
      excludePaused: true,
    });
    const qualifying = rows.filter(
      (r) => r.viewers >= MEDIA_RANKING.minViewers,
    );
    return {
      items:
        qualifying.length >= MEDIA_RANKING.minItems
          ? qualifying.map((r) => ({ videoId: r.itemId }))
          : [],
      windowDays: MEDIA_RANKING.windowDays,
    };
  }
}
