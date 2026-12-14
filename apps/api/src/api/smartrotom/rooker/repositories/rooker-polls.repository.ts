import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  rookerPolls,
  rookerPollVotes,
  RookerPoll,
} from '@/_db/schema/SmartRotomRooker';

/** Polls and their votes (rotom_rooker_polls, rotom_rooker_poll_votes). */
@Injectable()
export class RookerPollsRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  async insertPoll(
    postId: number,
    options: string[],
    expiresAt: Date,
  ): Promise<void> {
    await this.db.insert(rookerPolls).values({ postId, options, expiresAt });
  }

  async findPoll(postId: number): Promise<RookerPoll | null> {
    const rows = await this.db
      .select()
      .from(rookerPolls)
      .where(eq(rookerPolls.postId, postId))
      .limit(1);
    return rows[0] ?? null;
  }

  /**
   * One vote per player and poll: the composite primary key decides. Returns false when the
   * player had already voted (the insert is ignored), so two taps race to a single winner.
   */
  async insertVote(
    postId: number,
    uuid: string,
    optionIndex: number,
  ): Promise<boolean> {
    const [result] = await this.db
      .insert(rookerPollVotes)
      .ignore()
      .values({ postId, uuid, optionIndex });
    return result.affectedRows > 0;
  }

  async findPollsByPostIds(postIds: number[]): Promise<RookerPoll[]> {
    if (postIds.length === 0) return [];
    return this.db
      .select()
      .from(rookerPolls)
      .where(inArray(rookerPolls.postId, postIds));
  }

  /** Vote count per option, for every poll in `postIds` (options nobody picked are absent). */
  async tallies(
    postIds: number[],
  ): Promise<{ postId: number; optionIndex: number; c: number }[]> {
    if (postIds.length === 0) return [];
    const rows = await this.db
      .select({
        postId: rookerPollVotes.postId,
        optionIndex: rookerPollVotes.optionIndex,
        c: sql<number>`count(*)`,
      })
      .from(rookerPollVotes)
      .where(inArray(rookerPollVotes.postId, postIds))
      .groupBy(rookerPollVotes.postId, rookerPollVotes.optionIndex);
    return rows.map((r) => ({ ...r, c: Number(r.c) }));
  }

  /** The option the viewer picked in each poll of `postIds`. */
  async myVotes(
    postIds: number[],
    uuid: string,
  ): Promise<{ postId: number; optionIndex: number }[]> {
    if (postIds.length === 0) return [];
    return this.db
      .select({
        postId: rookerPollVotes.postId,
        optionIndex: rookerPollVotes.optionIndex,
      })
      .from(rookerPollVotes)
      .where(
        and(
          inArray(rookerPollVotes.postId, postIds),
          eq(rookerPollVotes.uuid, uuid),
        ),
      );
  }
}
