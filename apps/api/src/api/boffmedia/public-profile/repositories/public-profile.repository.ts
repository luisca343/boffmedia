import { Inject, Injectable, Logger } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import {
  and,
  desc,
  eq,
  inArray,
  isNull,
  isNotNull,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { currentRoles } from '@api/_utils/auth/roles.constants';
import {
  boffMediaUsers,
  boffMediaRoles,
  boffMediaUserRoles,
} from '@/_db/schema/BoffMedia';
import {
  boffMediaTournaments,
  boffMediaTournamentParticipants,
  TOURNAMENT_PARTICIPANT_STATUS,
  TOURNAMENT_STATUS,
} from '@/_db/schema/BoffMediaTournaments';
import {
  boffMediaAchievements,
  boffMediaEventParticipants,
  boffMediaEvents,
  boffMediaGames,
  boffMediaParticipantProgress,
  boffMediaParticipants,
  PARTICIPANT_STATUS,
} from '@/_db/schema/BoffMediaEvents';
import {
  boffMediaContentModeration,
  REPORTABLE_CONTENT,
} from '@/_db/schema/BoffMediaModeration';

/** Hard cap on each history list; a profile is not a data export. */
const PARTICIPATION_LIMIT = 100;

export interface TournamentParticipationRow {
  slug: string;
  name: string;
  status: string;
  gameId: number | null;
  gameTitle: string | null;
  startDate: Date | null;
  endDate: Date | null;
  /** The user's own entrant status inside the tournament. */
  entrantStatus: string;
  isChampion: boolean;
}

export interface EventParticipationRow {
  id: number;
  title: string;
  status: string;
  icon: string;
  gameId: number | null;
  gameName: string | null;
  startDate: Date | null;
  endDate: Date | null;
}

export interface PublicIdentityRow {
  id: number;
  name: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  bio: string | null;
  /** MySQL returns EXISTS as 1/0, not a boolean — coerce at the caller. */
  bioHidden: number;
  memberSince: Date | null;
}

@Injectable()
export class PublicProfileRepository {
  private readonly logger = new Logger(PublicProfileRepository.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  /**
   * The column list here is the privacy boundary, not a convenience.
   *
   * It selects public identity ONLY — never email, password hash or OAuth ids —
   * and the `deletedAt` filter keeps PII-scrubbed accounts from resurfacing. A
   * `select()` with no projection would quietly widen this the moment a column
   * is added to the users table, so it stays explicit.
   */
  async findPublicIdentityByHandle(
    handle: string,
  ): Promise<PublicIdentityRow | null> {
    const [user] = await this.db
      .select({
        id: boffMediaUsers.id,
        name: boffMediaUsers.username,
        avatarUrl: boffMediaUsers.profilePicture,
        coverUrl: boffMediaUsers.coverImage,
        bio: boffMediaUsers.bio,
        memberSince: boffMediaUsers.createdAt,
      })
      .from(boffMediaUsers)
      .where(
        and(
          eq(boffMediaUsers.username, handle),
          isNull(boffMediaUsers.deletedAt),
        ),
      );
    if (!user) return null;

    // Keep the moderation decision separate from identity availability. A
    // bound string also avoids comparing a CAST(id AS CHAR), whose collation
    // may differ from that of the ledger's indexed varchar column.
    try {
      const [hidden] = await this.db
        .select({ id: boffMediaContentModeration.id })
        .from(boffMediaContentModeration)
        .where(
          and(
            eq(
              boffMediaContentModeration.contentType,
              REPORTABLE_CONTENT.USER_PROFILE,
            ),
            eq(boffMediaContentModeration.contentId, String(user.id)),
            isNotNull(boffMediaContentModeration.hiddenAt),
          ),
        )
        .limit(1);
      return { ...user, bioHidden: hidden ? 1 : 0 };
    } catch (error) {
      // Fail closed on the bio, not on the entire account. Never expose text
      // whose moderation status could not be established.
      const cause = (error as { cause?: { code?: string } })?.cause?.code;
      this.logger.error(
        `Profile bio moderation lookup failed (${cause ?? 'unknown database error'})`,
      );
      return { ...user, bio: null, bioHidden: 1 };
    }
  }

  async findRoleNames(userId: number): Promise<string[]> {
    const roles = await this.db
      .select({ name: boffMediaRoles.name })
      .from(boffMediaUserRoles)
      .innerJoin(
        boffMediaRoles,
        eq(boffMediaRoles.id, boffMediaUserRoles.roleId),
      )
      .where(eq(boffMediaUserRoles.userId, userId));
    return currentRoles(roles.map((r) => r.name));
  }

  /**
   * Tournaments the user entered, newest first — PUBLIC ones only.
   *
   * The predicates are the privacy boundary: a draft is not published yet, an
   * entrant who withdrew or was dropped at the entry deadline never played, and
   * a tournament composed into a private event inherits that event's privacy
   * (tournaments have no visibility of their own).
   */
  async findTournamentParticipation(
    userId: number,
  ): Promise<TournamentParticipationRow[]> {
    const rows = await this.db
      .select({
        slug: boffMediaTournaments.slug,
        name: boffMediaTournaments.name,
        status: boffMediaTournaments.status,
        gameId: boffMediaTournaments.gameId,
        gameTitle: boffMediaGames.title,
        startDate: boffMediaTournaments.startDate,
        endDate: boffMediaTournaments.endDate,
        entrantStatus: boffMediaTournamentParticipants.status,
        isChampion: sql<number>`${boffMediaTournaments.championParticipantId} = ${boffMediaTournamentParticipants.id}`,
      })
      .from(boffMediaTournamentParticipants)
      .innerJoin(
        boffMediaTournaments,
        eq(
          boffMediaTournamentParticipants.tournamentId,
          boffMediaTournaments.id,
        ),
      )
      .leftJoin(
        boffMediaGames,
        eq(boffMediaTournaments.gameId, boffMediaGames.id),
      )
      .leftJoin(
        boffMediaEvents,
        eq(boffMediaTournaments.eventId, boffMediaEvents.id),
      )
      .where(
        and(
          eq(boffMediaTournamentParticipants.userId, userId),
          notInArray(boffMediaTournamentParticipants.status, [
            TOURNAMENT_PARTICIPANT_STATUS.WITHDREW,
            TOURNAMENT_PARTICIPANT_STATUS.DROPPED,
          ]),
          isNull(boffMediaTournaments.deletedAt),
          notInArray(boffMediaTournaments.status, [TOURNAMENT_STATUS.DRAFT]),
          or(
            isNull(boffMediaTournaments.eventId),
            and(
              eq(boffMediaEvents.visibility, 'public'),
              isNull(boffMediaEvents.deletedAt),
            ),
          ),
        ),
      )
      .orderBy(desc(boffMediaTournaments.createdAt))
      .limit(PARTICIPATION_LIMIT);

    return rows.map((r) => ({ ...r, isChampion: Number(r.isChampion) === 1 }));
  }

  /**
   * Events the user actively belongs to, newest first — PUBLIC ones only.
   * `removed` / `declined` memberships do not count as participation.
   */
  async findEventParticipation(
    userId: number,
  ): Promise<EventParticipationRow[]> {
    return this.db
      .select({
        id: boffMediaEvents.id,
        title: boffMediaEvents.title,
        status: boffMediaEvents.status,
        icon: boffMediaEvents.icon,
        gameId: boffMediaEvents.gameId,
        gameName: boffMediaGames.title,
        startDate: boffMediaEvents.startDate,
        endDate: boffMediaEvents.endDate,
      })
      .from(boffMediaEventParticipants)
      .innerJoin(
        boffMediaParticipants,
        eq(boffMediaParticipants.id, boffMediaEventParticipants.participantId),
      )
      .innerJoin(
        boffMediaEvents,
        and(
          eq(boffMediaEvents.id, boffMediaEventParticipants.eventId),
          eq(boffMediaEvents.visibility, 'public'),
          isNull(boffMediaEvents.deletedAt),
        ),
      )
      .leftJoin(boffMediaGames, eq(boffMediaGames.id, boffMediaEvents.gameId))
      .where(
        and(
          eq(boffMediaParticipants.userId, userId),
          inArray(boffMediaEventParticipants.status, [
            PARTICIPANT_STATUS.REGISTERED,
            PARTICIPANT_STATUS.CONFIRMED,
          ]),
        ),
      )
      .orderBy(desc(boffMediaEventParticipants.createdAt))
      .limit(PARTICIPATION_LIMIT);
  }

  /**
   * Points the user earned inside each of the given events (completed,
   * non-deleted achievements/medals), one grouped query — no per-event reads.
   */
  async findEventPoints(
    userId: number,
    eventIds: number[],
  ): Promise<Map<number, number>> {
    if (eventIds.length === 0) return new Map();
    const rows = await this.db
      .select({
        eventId: boffMediaAchievements.eventId,
        points: sql<number>`COALESCE(SUM(${boffMediaAchievements.points}), 0)`,
      })
      .from(boffMediaParticipantProgress)
      .innerJoin(
        boffMediaAchievements,
        and(
          eq(
            boffMediaAchievements.id,
            boffMediaParticipantProgress.achievementId,
          ),
          isNull(boffMediaAchievements.deletedAt),
        ),
      )
      .innerJoin(
        boffMediaParticipants,
        eq(
          boffMediaParticipants.id,
          boffMediaParticipantProgress.participantId,
        ),
      )
      .where(
        and(
          eq(boffMediaParticipants.userId, userId),
          eq(boffMediaParticipantProgress.isCompleted, true),
          inArray(boffMediaAchievements.eventId, eventIds),
        ),
      )
      .groupBy(boffMediaAchievements.eventId);
    const out = new Map<number, number>();
    for (const r of rows) {
      if (r.eventId != null) out.set(r.eventId, Number(r.points));
    }
    return out;
  }
}
