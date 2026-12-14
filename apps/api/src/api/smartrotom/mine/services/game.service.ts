import { MINE_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';
import {
  Injectable,
  Inject,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { IMineRepository } from '../repositories/interfaces/mine.repository.interface';

const MAX_ROUND_REWARDS = 5;

export interface GameStartResponse {
  idPartida: number; // Keep legacy naming for backward compatibility
  success?: boolean;
}

export interface GameEndRequest {
  gameId: number;
  rewards: { value: number; id: number }[];
}

export interface GameEndResponse {
  idPartida: number; // Keep legacy naming
  success?: boolean;
  rewardsProcessed?: number;
}

export enum ItemRarity {
  COMMON = 'common',
  UNCOMMON = 'uncommon',
  RARE = 'rare',
  EPIC = 'epic',
  LEGENDARY = 'legendary',
}

@Injectable()
export class GameService {
  constructor(
    @Inject(MINE_REPOSITORY_TOKEN)
    private readonly mineRepository: IMineRepository,
  ) {}

  async startGame(uuid: string): Promise<GameStartResponse> {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }

    // Create new game session
    const result = await this.mineRepository.createGameSession(uuid);

    return {
      idPartida: result.insertId,
    };
  }

  async endGame(
    uuid: string,
    rewards: { value: number; id: number }[],
  ): Promise<GameEndResponse> {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }

    if (!Array.isArray(rewards)) {
      throw new BadRequestException('Rewards must be an array');
    }

    // Get the latest game session for this player
    const gameSession = await this.mineRepository.findLatestGameSession(uuid);
    if (!gameSession) {
      throw new NotFoundException('No active game session found');
    }

    // A round holds at most 5 distinct finds (non-DTO callers get the same rule).
    const requestedIds = rewards.map((r) => r.id);
    const distinctIds = new Set(requestedIds);
    if (requestedIds.length > MAX_ROUND_REWARDS) {
      throw new BadRequestException(
        `A round holds at most ${MAX_ROUND_REWARDS} rewards`,
      );
    }
    if (distinctIds.size !== requestedIds.length) {
      throw new BadRequestException('Reward ids must be distinct');
    }

    // A round's haul is saved once; a second call would double the grant.
    if (await this.mineRepository.hasGameRewards(gameSession.id)) {
      throw new ConflictException("This round's haul is already saved.");
    }

    // Validate rewards exist
    const validRewards =
      await this.mineRepository.findRewardsByIds(requestedIds);

    if (validRewards.length !== distinctIds.size) {
      throw new BadRequestException('Some rewards do not exist');
    }

    // The stored value and rarity come from the reward table, never from the client.
    const tableRow = (id: number) => validRewards.find((r) => r.id === id)!;

    await this.mineRepository.createGameRewards(
      gameSession.id,
      rewards.map((reward) => ({
        rewardId: reward.id,
        value: tableRow(reward.id).value,
      })),
    );

    // Create inventory entries
    const inventoryEntries = rewards.map((reward) => {
      const rewardData = tableRow(reward.id);
      return {
        uuid,
        itemId: rewardData.itemId,
        itemType: rewardData.type,
        name: rewardData.name,
        amount: 1,
        sourceType: 'mine',
        sourceId: gameSession.id,
        used: 0,
        rarity: this.calculateRarityFromWeight(rewardData.value),
      };
    });

    await this.mineRepository.createInventoryEntries(inventoryEntries);

    return {
      idPartida: gameSession.id,
      success: true,
      rewardsProcessed: rewards.length,
    };
  }

  async validateGameSession(gameId: number, uuid: string): Promise<boolean> {
    const gameSession = await this.mineRepository.findGameSession(gameId);
    return gameSession?.uuid === uuid;
  }

  private calculateRarityFromWeight(weight: number): string {
    if (weight >= 1000) return ItemRarity.LEGENDARY;
    if (weight >= 500) return ItemRarity.EPIC;
    if (weight >= 200) return ItemRarity.RARE;
    if (weight >= 50) return ItemRarity.UNCOMMON;
    return ItemRarity.COMMON;
  }
}
