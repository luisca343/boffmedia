import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { boffMediaUsers } from '@/_db/schema/BoffMedia';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import { boffMediaUserTwitchLinks } from '@/_db/schema/BoffMediaLinkedAccounts';

/** View of a link row. */
export interface TwitchLinkSummary {
  userId: number;
  login: string;
  wallConsent: boolean;
}

export interface UpsertTwitchLink {
  userId: number;
  login: string;
  wallConsent: boolean;
}

export interface WallCreatorRow {
  userId: number;
  twitchId: string;
  login: string;
  username: string;
  /** Minecraft uuid and in-game name; null when the account has no player. */
  uuid: string | null;
  playerName: string | null;
}

/** Storage for boffmedia_user_twitch_links. No business logic here. */
@Injectable()
export class TwitchLinksRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  async findSummary(userId: number): Promise<TwitchLinkSummary | undefined> {
    const rows = await this.db
      .select({
        userId: boffMediaUserTwitchLinks.userId,
        login: boffMediaUserTwitchLinks.login,
        wallConsent: boffMediaUserTwitchLinks.wallConsent,
      })
      .from(boffMediaUserTwitchLinks)
      .where(eq(boffMediaUserTwitchLinks.userId, userId))
      .limit(1);
    return rows[0];
  }

  async upsertLink(link: UpsertTwitchLink): Promise<void> {
    const { userId, ...rest } = link;
    await this.db
      .insert(boffMediaUserTwitchLinks)
      .values({ userId, ...rest })
      .onDuplicateKeyUpdate({ set: rest });
  }

  /** Returns false when the account has no link row. */
  async setWallConsent(userId: number, wallConsent: boolean): Promise<boolean> {
    const [res] = await this.db
      .update(boffMediaUserTwitchLinks)
      .set({ wallConsent })
      .where(eq(boffMediaUserTwitchLinks.userId, userId));
    return res.affectedRows > 0;
  }

  /** Delete only the link row (GDPR soft-delete already cleared twitch_id). */
  async deleteByUser(userId: number): Promise<void> {
    await this.db
      .delete(boffMediaUserTwitchLinks)
      .where(eq(boffMediaUserTwitchLinks.userId, userId));
  }

  /** Unlink: delete the row (login and consent together) and clear the
   *  account's twitch_id in ONE transaction. */
  async unlinkTx(userId: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .delete(boffMediaUserTwitchLinks)
        .where(eq(boffMediaUserTwitchLinks.userId, userId));
      await tx
        .update(boffMediaUsers)
        .set({ twitchId: null })
        .where(eq(boffMediaUsers.id, userId));
    });
  }

  /** Accounts that opted in to the server wall and still have a Twitch id. */
  async listWallCreators(): Promise<WallCreatorRow[]> {
    const rows = await this.db
      .select({
        userId: boffMediaUserTwitchLinks.userId,
        twitchId: boffMediaUsers.twitchId,
        login: boffMediaUserTwitchLinks.login,
        username: boffMediaUsers.username,
        uuid: boffMediaUsers.uuid,
        playerName: rotomUsers.username,
      })
      .from(boffMediaUserTwitchLinks)
      .innerJoin(
        boffMediaUsers,
        eq(boffMediaUsers.id, boffMediaUserTwitchLinks.userId),
      )
      .leftJoin(rotomUsers, eq(rotomUsers.uuid, boffMediaUsers.uuid))
      .where(
        and(
          eq(boffMediaUserTwitchLinks.wallConsent, true),
          isNotNull(boffMediaUsers.twitchId),
          isNull(boffMediaUsers.deletedAt),
        ),
      );
    return rows.filter((r): r is WallCreatorRow => r.twitchId !== null);
  }
}
