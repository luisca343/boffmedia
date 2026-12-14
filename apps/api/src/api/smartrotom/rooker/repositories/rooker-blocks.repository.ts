import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, eq, or, sql } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import { rookerBlocks, rookerFollows } from '@/_db/schema/SmartRotomRooker';
import { INSTITUTION_UUID_LIST } from '../institutions';

/** How `viewer` stands with `other`, from the two directions of the pair. */
export interface BlockRelation {
  /** The viewer blocked the other player. */
  viewerBlocked: boolean;
  /** The viewer muted the other player (and has not blocked them). */
  viewerMuted: boolean;
  /** The other player blocked the viewer. */
  blockedYou: boolean;
}

/** Mutes and blocks (rotom_rooker_blocks). Reads below never include institution accounts. */
@Injectable()
export class RookerBlocksRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  async userExists(uuid: string): Promise<boolean> {
    const rows = await this.db
      .select({ uuid: rotomUsers.uuid })
      .from(rotomUsers)
      .where(eq(rotomUsers.uuid, uuid))
      .limit(1);
    return rows.length > 0;
  }

  /**
   * A block replaces a mute (same key) and removes the follows between the two in both
   * directions, in one transaction so a half-applied block can never leave a follow behind.
   */
  async block(blockerUuid: string, targetUuid: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .insert(rookerBlocks)
        .values({ blockerUuid, targetUuid, kind: 'block' })
        .onDuplicateKeyUpdate({ set: { kind: 'block' } });
      await tx
        .delete(rookerFollows)
        .where(
          or(
            and(
              eq(rookerFollows.followerUuid, blockerUuid),
              eq(rookerFollows.followeeUuid, targetUuid),
            ),
            and(
              eq(rookerFollows.followerUuid, targetUuid),
              eq(rookerFollows.followeeUuid, blockerUuid),
            ),
          ),
        );
    });
  }

  /** A mute never downgrades an existing block: the duplicate-key branch keeps the kind. */
  async mute(blockerUuid: string, targetUuid: string): Promise<void> {
    await this.db
      .insert(rookerBlocks)
      .values({ blockerUuid, targetUuid, kind: 'mute' })
      .onDuplicateKeyUpdate({ set: { kind: sql`${rookerBlocks.kind}` } });
  }

  /** Removes the row only when it is of this kind: Dejar de silenciar never lifts a block. */
  async remove(
    blockerUuid: string,
    targetUuid: string,
    kind: 'block' | 'mute',
  ): Promise<void> {
    await this.db
      .delete(rookerBlocks)
      .where(
        and(
          eq(rookerBlocks.blockerUuid, blockerUuid),
          eq(rookerBlocks.targetUuid, targetUuid),
          eq(rookerBlocks.kind, kind),
        ),
      );
  }

  /**
   * Whose trinos `viewer` must not see: the players they muted or blocked, plus the players
   * who blocked them (a block hides both ways; a mute only hides for the muter). Institution
   * accounts are never listed, so a block or mute can never hide an official notice.
   */
  async hiddenAuthorsFor(viewer: string | undefined): Promise<string[]> {
    if (!viewer) return [];
    const rows = await this.db
      .select({
        blocker: rookerBlocks.blockerUuid,
        target: rookerBlocks.targetUuid,
        kind: rookerBlocks.kind,
      })
      .from(rookerBlocks)
      .where(
        or(
          eq(rookerBlocks.blockerUuid, viewer),
          and(
            eq(rookerBlocks.targetUuid, viewer),
            eq(rookerBlocks.kind, 'block'),
          ),
        ),
      );
    const hidden = new Set<string>();
    for (const r of rows)
      hidden.add(r.blocker === viewer ? r.target : r.blocker);
    for (const uuid of INSTITUTION_UUID_LIST) hidden.delete(uuid);
    return [...hidden];
  }

  async relationBetween(viewer: string, other: string): Promise<BlockRelation> {
    const rows = await this.db
      .select({
        blocker: rookerBlocks.blockerUuid,
        kind: rookerBlocks.kind,
      })
      .from(rookerBlocks)
      .where(
        or(
          and(
            eq(rookerBlocks.blockerUuid, viewer),
            eq(rookerBlocks.targetUuid, other),
          ),
          and(
            eq(rookerBlocks.blockerUuid, other),
            eq(rookerBlocks.targetUuid, viewer),
          ),
        ),
      );
    const mine = rows.find((r) => r.blocker === viewer);
    const theirs = rows.find((r) => r.blocker === other);
    return {
      viewerBlocked: mine?.kind === 'block',
      viewerMuted: mine?.kind === 'mute',
      blockedYou: theirs?.kind === 'block',
    };
  }
}
