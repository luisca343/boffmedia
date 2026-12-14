import { Injectable, Inject, BadRequestException } from '@nestjs/common';
import {
  IMineRepository,
  PlayerStatistics,
  RankingEntry,
  UnclaimedItem,
  HistoryEntry,
  HistoryPage,
} from '../repositories/interfaces/mine.repository.interface';
import { MINE_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';

export interface PlayerHistory {
  [gameId: number]: HistoryEntry[];
}

export interface ClaimResponse {
  /** Only the items this call won. Grant from this, never from a client-side
   *  view of what was unclaimed. Kept in sync with `entities/claim-response.entity.ts`,
   *  which is what Swagger and `generate:shared` read. */
  claimedItems: UnclaimedItem[];
  claimedIds: number[];
  totalClaimed: number;
  success: boolean;
}

export interface PlayerStatisticsResponse extends PlayerStatistics {
  ranking: { rank: number; totalValue: number } | null;
}

@Injectable()
export class PlayerService {
  constructor(
    @Inject(MINE_REPOSITORY_TOKEN)
    private readonly mineRepository: IMineRepository,
  ) {}

  async getPlayerHistory(
    uuid: string,
    page?: HistoryPage,
  ): Promise<PlayerHistory> {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }

    const historyEntries = page
      ? await this.mineRepository.findPlayerHistory(uuid, page)
      : await this.mineRepository.findPlayerHistory(uuid);

    // Group by game ID
    const groupedHistory = historyEntries.reduce((acc, entry) => {
      if (!acc[entry.id]) {
        acc[entry.id] = [];
      }
      acc[entry.id].push(entry);
      return acc;
    }, {} as PlayerHistory);

    return groupedHistory;
  }

  async getPlayerRanking(): Promise<RankingEntry[]> {
    return this.mineRepository.findTopPlayers(50);
  }

  async getPlayerRank(
    uuid: string,
  ): Promise<{ rank: number; totalValue: number } | null> {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }

    return this.mineRepository.findPlayerRanking(uuid);
  }

  async getUnclaimedRewards(uuid: string): Promise<UnclaimedItem[]> {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }

    const unclaimedItems = await this.mineRepository.findUnclaimedItems(uuid);

    // Aggregate items by itemId
    const aggregatedItems = new Map<string, UnclaimedItem>();

    for (const item of unclaimedItems) {
      const existingItem = aggregatedItems.get(item.itemId);

      if (existingItem) {
        existingItem.amount = (existingItem.amount || 1) + (item.amount || 1);
      } else {
        // Create new aggregated item
        aggregatedItems.set(item.itemId, {
          id: item.id,
          itemId: item.itemId,
          type: item.type,
          amount: item.amount || 1,
        });
      }
    }

    return Array.from(aggregatedItems.values());
  }

  async claimRewards(uuid: string): Promise<ClaimResponse> {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }

    // Claims and reports in one atomic step. Callers must grant from `claimedItems`
    // and never from their own view of what was unclaimed: an empty list here means
    // a concurrent claim already took the rows, and granting anyway duplicates items.
    const claimedItems = await this.mineRepository.claimUnclaimedFor(uuid);

    return {
      claimedItems,
      claimedIds: claimedItems.map((item) => item.id),
      totalClaimed: claimedItems.length,
      success: true,
    };
  }

  async getPlayerStatistics(uuid: string): Promise<PlayerStatisticsResponse> {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }

    const [stats, ranking] = await Promise.all([
      this.mineRepository.getPlayerStats(uuid),
      this.mineRepository.findPlayerRanking(uuid),
    ]);

    return {
      ...stats,
      ranking,
    };
  }

  async validatePlayerExists(uuid: string): Promise<boolean> {
    const energy = await this.mineRepository.findPlayerEnergy(uuid);
    return energy !== null;
  }
}
