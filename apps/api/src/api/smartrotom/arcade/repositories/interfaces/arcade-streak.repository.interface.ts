import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import type { RotomArcadeStreak } from '@/_db/schema/SmartRotom';
import { BaseRepository } from '@api/_utils/repositories/base-repository.interface';
import { CreateArcadeStreakDto } from '../../dto/create-arcade-streak.dto';
import { UpdateArcadeStreakDto } from '../../dto/update-arcade-streak.dto';

export interface IArcadeStreakRepository extends BaseRepository<any, any, any> {
  findByUuid(uuid: string): Promise<any | null>;
  createUserStreak(
    streakData: CreateArcadeStreakDto,
  ): Promise<{ insertId: number }>;
  updateUserStreak(
    uuid: string,
    streakData: UpdateArcadeStreakDto,
  ): Promise<any>;
  resetStreak(uuid: string): Promise<boolean>;
  incrementStreak(uuid: string): Promise<any>;
  /** Runs `work` in one transaction holding the streak row's FOR UPDATE lock. */
  withLockedStreak<T>(
    uuid: string,
    work: (tx: DrizzleTx, row: RotomArcadeStreak) => Promise<T>,
  ): Promise<T>;
  /** The claim's increment on the locking transaction; returns the new row. */
  incrementStreakInTx(tx: DrizzleTx, uuid: string): Promise<RotomArcadeStreak>;
  getStreakStats(uuid: string): Promise<any | null>;
}
