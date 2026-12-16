import { Injectable, Inject } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { rotomChatBlocks } from '@/_db/schema/SmartRotomChat';
import { rotomUsers } from '@/_db/schema/SmartRotom';

export interface BlockedPlayerRow {
  uuid: string;
  username: string;
  createdAt: Date;
}

@Injectable()
export class ChatBlockRepository {
  constructor(
    @Inject(DRIZZLE) private db: MySql2Database<Record<string, never>>,
  ) {}

  /** Everyone `blockerUuid` has blocked, newest first, with their username. */
  async findBlockedBy(blockerUuid: string): Promise<BlockedPlayerRow[]> {
    return this.db
      .select({
        uuid: rotomChatBlocks.blockedUuid,
        username: rotomUsers.username,
        createdAt: rotomChatBlocks.createdAt,
      })
      .from(rotomChatBlocks)
      .innerJoin(rotomUsers, eq(rotomUsers.uuid, rotomChatBlocks.blockedUuid))
      .where(eq(rotomChatBlocks.blockerUuid, blockerUuid))
      .orderBy(desc(rotomChatBlocks.createdAt));
  }

  /** Idempotent: blocking someone already blocked changes nothing. */
  async putBlock(blockerUuid: string, blockedUuid: string): Promise<void> {
    await this.db
      .insert(rotomChatBlocks)
      .values({ blockerUuid, blockedUuid })
      .onDuplicateKeyUpdate({ set: { blockerUuid } });
  }

  async deleteBlock(blockerUuid: string, blockedUuid: string): Promise<void> {
    await this.db
      .delete(rotomChatBlocks)
      .where(
        and(
          eq(rotomChatBlocks.blockerUuid, blockerUuid),
          eq(rotomChatBlocks.blockedUuid, blockedUuid),
        ),
      );
  }

  /** True when a block exists in either direction between `a` and `b`. */
  async isBlockedEitherWay(a: string, b: string): Promise<boolean> {
    return this.isAnyBlockedEitherWay(a, [b]);
  }

  /** True when `actor` and any of `others` have a block between them, either way. */
  async isAnyBlockedEitherWay(
    actor: string,
    others: string[],
  ): Promise<boolean> {
    if (others.length === 0) return false;
    const rows = await this.db
      .select({ blocker: rotomChatBlocks.blockerUuid })
      .from(rotomChatBlocks)
      .where(
        or(
          and(
            eq(rotomChatBlocks.blockerUuid, actor),
            inArray(rotomChatBlocks.blockedUuid, others),
          ),
          and(
            eq(rotomChatBlocks.blockedUuid, actor),
            inArray(rotomChatBlocks.blockerUuid, others),
          ),
        ),
      )
      .limit(1);
    return rows.length > 0;
  }
}
