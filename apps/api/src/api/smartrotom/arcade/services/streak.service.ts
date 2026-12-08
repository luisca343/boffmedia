import {
  Injectable,
  Inject,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { RotomArcadeStreak } from '@/_db/schema/SmartRotom';
import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ARCADE_STREAK_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';
import { IArcadeStreakRepository } from '../repositories/interfaces/arcade-streak.repository.interface';
import { CreateArcadeStreakDto } from '../dto/create-arcade-streak.dto';
import { UpdateArcadeStreakDto } from '../dto/update-arcade-streak.dto';
import { ArcadeStreak } from '../entities/arcade-streak.entity';
import { loadRewardsConfig } from '@api/smartrotom/_main/_config/daily-rewards.config';
import {
  arcadeDayOf,
  claimedToday as hasClaimedToday,
  nextArcadeReset,
} from '../_utils/arcade-day';

/** What `claimInTransaction` hands to the grant callback. */
export interface ClaimContext {
  reward: any;
  /** The Arcade day (Madrid, 06:00 rollover) being claimed, 'YYYY-MM-DD'. */
  claimDay: string;
  /** The streak row after the increment. */
  streak: RotomArcadeStreak;
}

@Injectable()
export class StreakService {
  constructor(
    @Inject(ARCADE_STREAK_REPOSITORY_TOKEN)
    private readonly arcadeStreakRepository: IArcadeStreakRepository,
  ) {}

  // ==================== VALIDATION METHODS ====================

  private validateUuid(uuid: string): void {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }
  }

  // ==================== STREAK MANAGEMENT ====================

  async getUserStreak(uuid: string): Promise<ArcadeStreak> {
    this.validateUuid(uuid);

    const now = new Date();
    const nextResetTime = nextArcadeReset(now);

    // Get user streak record from database or create default
    let streakRecord = await this.arcadeStreakRepository.findByUuid(uuid);

    if (!streakRecord) {
      // Create new streak record for user
      const newStreakData: CreateArcadeStreakDto = {
        uuid,
        streak: 0,
        totalClaims: 0,
      };

      await this.arcadeStreakRepository.createUserStreak(newStreakData);
      streakRecord = await this.arcadeStreakRepository.findByUuid(uuid);

      if (!streakRecord) {
        throw new NotFoundException('Failed to create streak record');
      }
    }

    // Get current rewards config
    const rewardsConfig = loadRewardsConfig();

    // Check if banner has changed
    const bannerChanged =
      streakRecord.lastBanner && streakRecord.lastBanner !== rewardsConfig.name;
    const effectiveStreak = bannerChanged ? 0 : streakRecord.streak;

    // Determine if the player has claimed in the current Arcade day (06:00 Madrid rollover).
    const claimedToday = hasClaimedToday(streakRecord, now);

    // Calculate current day in streak cycle
    let currentDay = effectiveStreak % rewardsConfig.totalDays;
    if (!claimedToday) currentDay = currentDay + 1;
    if (currentDay === 0) currentDay = rewardsConfig.totalDays;

    // Get next reward information
    const nextReward = this.getRewardForDay(
      claimedToday ? currentDay + 1 : currentDay,
      rewardsConfig,
    );

    // Return complete streak information
    return {
      lastClaimed: streakRecord.lastClaimed,
      streak: streakRecord.streak,
      totalClaims: streakRecord.totalClaims,
      lastBanner: streakRecord.lastBanner,
      currentDay,
      totalDays: rewardsConfig.totalDays,
      nextReward,
      currentBanner: rewardsConfig.name,
      claimedToday,
      nextResetTime: nextResetTime.toISOString(),
      bannerChanged,
    };
  }

  async canClaimReward(
    uuid: string,
  ): Promise<{ canClaim: boolean; streak: ArcadeStreak }> {
    this.validateUuid(uuid);

    const streak = await this.getUserStreak(uuid);
    return { canClaim: !streak.claimedToday, streak };
  }

  /**
   * The claim, atomically: locks the player's streak row, refuses a second claim in the same
   * Arcade day, increments, and runs `grant` on the SAME transaction so the streak and the
   * reward commit together or not at all. The row must already exist (the facade ensures it).
   *
   * A deadlock or lock wait timeout re-runs this whole callback, so `grant` has to return its
   * result and not accumulate it in a closure.
   */
  async claimInTransaction<T>(
    uuid: string,
    grant: (tx: DrizzleTx, claim: ClaimContext) => Promise<T>,
  ): Promise<T> {
    this.validateUuid(uuid);

    return this.arcadeStreakRepository.withLockedStreak(
      uuid,
      async (tx, row) => {
        const now = new Date();
        if (hasClaimedToday(row, now)) {
          throw new ConflictException({
            message: 'Daily reward already claimed today',
            code: ApiErrorCode.ARCADE_STREAK_ALREADY_CLAIMED,
            userMessage: 'Ya has reclamado la recompensa de hoy.',
          });
        }

        const updated = await this.arcadeStreakRepository.incrementStreakInTx(
          tx,
          uuid,
        );
        const reward = this.calculateReward(updated.streak);

        return grant(tx, {
          reward,
          claimDay: arcadeDayOf(now),
          streak: updated,
        });
      },
    );
  }

  async resetUserStreak(
    uuid: string,
  ): Promise<{ success: boolean; message: string }> {
    this.validateUuid(uuid);

    const success = await this.arcadeStreakRepository.resetStreak(uuid);

    if (!success) {
      throw new NotFoundException('Streak not found or already reset');
    }

    return {
      success: true,
      message: 'Streak reset successfully',
    };
  }

  async getStreakStats(uuid: string): Promise<ArcadeStreak> {
    this.validateUuid(uuid);

    const stats = await this.arcadeStreakRepository.getStreakStats(uuid);

    if (!stats) {
      throw new NotFoundException('Streak stats not found');
    }

    return stats;
  }

  async updateLastBanner(uuid: string, banner: string): Promise<ArcadeStreak> {
    this.validateUuid(uuid);

    if (!banner) {
      throw new BadRequestException('Banner name is required');
    }

    const updateData: UpdateArcadeStreakDto = {
      lastBanner: banner,
    };

    const streak = await this.arcadeStreakRepository.findByUuid(uuid);
    if (!streak) {
      throw new NotFoundException('Streak record not found');
    }

    return this.arcadeStreakRepository.updateUserStreak(uuid, updateData);
  }

  // ==================== PRIVATE HELPER METHODS ====================

  private calculateReward(streakDay: number): any {
    const rewardsConfig = loadRewardsConfig();
    const reward = this.getRewardForDay(streakDay, rewardsConfig);
    return reward;
  }

  /** The reward config row for a streak day (cycles over `totalDays`). */
  getRewardForStreak(streakDay: number): any {
    return this.calculateReward(streakDay);
  }

  private getRewardForDay(day: number, rewardsConfig: any): any {
    const dayInCycle = ((day - 1) % rewardsConfig.totalDays) + 1;
    const rewardConfig = rewardsConfig.rewards.find(
      (r: any) => r.day === dayInCycle,
    );

    return (
      rewardConfig || {
        day: dayInCycle,
        type: 'CURRENCY',
        amount: 100,
        description: `Day ${dayInCycle} reward`,
      }
    );
  }
}
