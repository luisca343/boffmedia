import { Injectable, Inject } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { eq, sql } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import { retryDeadlocks } from '@api/_utils/drizzle/retry-deadlocks';
import { BaseRepositoryImpl } from '@api/_utils/repositories/base-repository';
import { IArcadeStreakRepository } from './interfaces/arcade-streak.repository.interface';
import { CreateArcadeStreakDto } from '../dto/create-arcade-streak.dto';
import { UpdateArcadeStreakDto } from '../dto/update-arcade-streak.dto';
import { ArcadeStreak } from '../entities/arcade-streak.entity';
import { RotomArcadeStreak, rotomArcadeStreaks } from '@/_db/schema/SmartRotom';

@Injectable()
export class ArcadeStreakRepository
  extends BaseRepositoryImpl<
    ArcadeStreak,
    CreateArcadeStreakDto,
    UpdateArcadeStreakDto
  >
  implements IArcadeStreakRepository
{
  constructor(@Inject(DRIZZLE) db: MySql2Database<Record<string, never>>) {
    super(db, rotomArcadeStreaks);
  }

  async create(data: CreateArcadeStreakDto): Promise<ArcadeStreak> {
    const result = await this.db.insert(rotomArcadeStreaks).values({
      uuid: data.uuid,
      streak: data.streak || 0,
      lastClaimed: data.lastClaimed ? new Date(data.lastClaimed) : null,
      lastBanner: data.lastBanner || null,
      totalClaims: data.totalClaims || 0,
    } as RotomArcadeStreak);
    return this.findById(result[0].insertId) as Promise<ArcadeStreak>;
  }

  async update(id: number, data: UpdateArcadeStreakDto): Promise<ArcadeStreak> {
    const updateData: Partial<RotomArcadeStreak> = {};
    if (data.uuid) updateData.uuid = data.uuid;
    if (typeof data.streak !== 'undefined') updateData.streak = data.streak;
    if (data.lastClaimed) updateData.lastClaimed = new Date(data.lastClaimed);
    if (data.lastBanner) updateData.lastBanner = data.lastBanner;
    if (typeof data.totalClaims !== 'undefined')
      updateData.totalClaims = data.totalClaims;

    await this.db
      .update(rotomArcadeStreaks)
      .set(this.pinLastClaimed(updateData))
      .where(eq(rotomArcadeStreaks.id, id));
    return this.findById(id) as Promise<ArcadeStreak>;
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.db
      .delete(rotomArcadeStreaks)
      .where(eq(rotomArcadeStreaks.id, id));
    return result[0].affectedRows > 0;
  }

  async findByUuid(uuid: string): Promise<RotomArcadeStreak> {
    const result = await this.db
      .select()
      .from(rotomArcadeStreaks)
      .where(eq(rotomArcadeStreaks.uuid, uuid))
      .limit(1);
    return result[0] || null;
  }

  /**
   * Creates the player's streak row if it does not exist. `lastClaimed` is left to the column
   * default (the column is NOT NULL, so an explicit null fails under strict mode) and a second
   * concurrent insert for the same uuid is a no-op instead of a unique-key error.
   */
  async createUserStreak(streakData: any): Promise<{ insertId: number }> {
    await this.db
      .insert(rotomArcadeStreaks)
      .values({
        uuid: streakData.uuid,
        streak: streakData.streak || 0,
        lastBanner: streakData.lastBanner || null,
        totalClaims: streakData.totalClaims || 0,
      } as RotomArcadeStreak)
      .onDuplicateKeyUpdate({ set: { id: sql`id` } });
    // insertId is not reliable after a no-op duplicate, so read the id back.
    const row = await this.findByUuid(streakData.uuid);
    return { insertId: row.id };
  }

  async updateUserStreak(
    uuid: string,
    streakData: any,
  ): Promise<RotomArcadeStreak> {
    const updateData: Partial<RotomArcadeStreak> = {};
    if (typeof streakData.streak !== 'undefined')
      updateData.streak = streakData.streak;
    if (streakData.lastClaimed)
      updateData.lastClaimed = new Date(streakData.lastClaimed);
    if (streakData.lastBanner) updateData.lastBanner = streakData.lastBanner;
    if (typeof streakData.totalClaims !== 'undefined')
      updateData.totalClaims = streakData.totalClaims;

    await this.db
      .update(rotomArcadeStreaks)
      .set(this.pinLastClaimed(updateData))
      .where(eq(rotomArcadeStreaks.uuid, uuid));
    return this.findByUuid(uuid) as Promise<RotomArcadeStreak>;
  }

  async resetStreak(uuid: string): Promise<boolean> {
    const result = await this.db
      .update(rotomArcadeStreaks)
      // Resetting the streak is the counter only. last_claimed is pinned so the column's
      // ON UPDATE CURRENT_TIMESTAMP does not read the reset as a claim.
      .set(this.pinLastClaimed({ streak: 0 }))
      .where(eq(rotomArcadeStreaks.uuid, uuid));
    return result[0].affectedRows > 0;
  }

  async incrementStreak(uuid: string): Promise<RotomArcadeStreak> {
    await this.db
      .update(rotomArcadeStreaks)
      .set({
        streak: sql`${rotomArcadeStreaks.streak} + 1`,
        lastClaimed: new Date(),
        totalClaims: sql`${rotomArcadeStreaks.totalClaims} + 1`,
      } as any)
      .where(eq(rotomArcadeStreaks.uuid, uuid));
    return this.findByUuid(uuid) as Promise<RotomArcadeStreak>;
  }

  /**
   * Runs `work` inside one transaction that holds the streak row's lock (SELECT ... FOR
   * UPDATE) until it commits, so two claims for the same player serialize. A deadlock or lock
   * wait timeout re-runs the whole transaction, so `work` must return its result and not
   * accumulate it in a closure.
   */
  async withLockedStreak<T>(
    uuid: string,
    work: (tx: DrizzleTx, row: RotomArcadeStreak) => Promise<T>,
  ): Promise<T> {
    return retryDeadlocks(() =>
      this.db.transaction(async (tx) => {
        const [row] = await tx
          .select()
          .from(rotomArcadeStreaks)
          .where(eq(rotomArcadeStreaks.uuid, uuid))
          .limit(1)
          .for('update');
        if (!row) {
          throw new Error(`Arcade streak row not found for ${uuid}`);
        }
        return work(tx, row);
      }),
    );
  }

  /** The claim's increment, on the transaction that holds the lock. Returns the new row. */
  async incrementStreakInTx(
    tx: DrizzleTx,
    uuid: string,
  ): Promise<RotomArcadeStreak> {
    await tx
      .update(rotomArcadeStreaks)
      .set({
        streak: sql`${rotomArcadeStreaks.streak} + 1`,
        lastClaimed: new Date(),
        totalClaims: sql`${rotomArcadeStreaks.totalClaims} + 1`,
      } as any)
      .where(eq(rotomArcadeStreaks.uuid, uuid));
    const [row] = await tx
      .select()
      .from(rotomArcadeStreaks)
      .where(eq(rotomArcadeStreaks.uuid, uuid))
      .limit(1);
    return row;
  }

  /**
   * The column is ON UPDATE CURRENT_TIMESTAMP, so any UPDATE that does not name it moves it,
   * and `last_claimed` is what decides whether today's reward was taken. Only a claim may move
   * it, so every other UPDATE pins it to its current value.
   */
  private pinLastClaimed(
    set: Partial<RotomArcadeStreak>,
  ): Partial<RotomArcadeStreak> {
    return set.lastClaimed
      ? set
      : ({ ...set, lastClaimed: sql`last_claimed` } as any);
  }

  async getStreakStats(uuid: string): Promise<RotomArcadeStreak | null> {
    return this.findByUuid(uuid);
  }
}
