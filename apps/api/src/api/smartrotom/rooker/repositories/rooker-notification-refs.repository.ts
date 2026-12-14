import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import {
  and,
  countDistinct,
  desc,
  eq,
  inArray,
  isNull,
  lte,
  not,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { rotomNotifications, rotomUsers } from '@/_db/schema/SmartRotom';
import {
  RookerNotificationKind,
  rookerNotificationRefs,
  rookerPosts,
  rookerProfiles,
} from '@/_db/schema/SmartRotomRooker';
import type { RookerInboxFilter } from '../types/rooker.types';

/** How many actor handles a grouped row names; the rest is `actorCount - actors.length`. */
export const MAX_GROUP_ACTORS = 3;
/** Same bound as MarkRookerReadDto.ids: a group never hands back more ids than one call takes. */
export const MAX_GROUP_IDS = 200;

export interface NotificationActor {
  uuid: string;
  username: string;
  handle: string | null;
  displayName: string | null;
}

/** One inbox row: a single notification, or every reaction / retrino on one trino. */
export interface NotificationGroup {
  /** `legacy` = written before SL7, so it has no ref and is never grouped. */
  kind: RookerNotificationKind | 'legacy';
  postId: number | null;
  actors: NotificationActor[];
  actorCount: number;
  /** Member notification ids, unread first, at most MAX_GROUP_IDS. */
  ids: number[];
  isRead: boolean;
  createdAt: Date | null;
  // `title` and `link` only for legacy rows, which have no ref to build a sentence from;
  // `body` also for a reply or mention (the words, as a preview).
  title: string | null;
  body: string | null;
  link: string | null;
}

/** A notification row as the dedupe lookup and the writer see it. */
export interface NewRef {
  notificationId: number;
  kind: RookerNotificationKind;
  actorUuid: string;
  postId: number | null;
}

const n = rotomNotifications;
const r = rookerNotificationRefs;

// Reactions and retrinos on the same trino collapse into one row; everything else (a reply,
// a mention, a follow, a pre-SL7 row) stands alone, keyed by its own id. The literals are
// raw SQL (not bound parameters) so MySQL can see that the SELECT and GROUP BY expressions
// are the same one under ONLY_FULL_GROUP_BY.
const GROUP_KEY = sql`CASE WHEN ${r.kind} IN ('reaction', 'retrino') AND ${r.postId} IS NOT NULL THEN CONCAT(${r.kind}, ':', ${r.postId}) ELSE CONCAT('n:', ${n.id}) END`;

// S2: a trino or an actor that was hard-deleted takes its ref with it (FK cascade) but leaves
// the bell row behind, which would then read as a stale «legacy» row. A row with no ref whose
// link names a trino (or a profile) that no longer exists is such a leftover, so it drops out of
// the inbox. Real pre-SL7 rows keep showing: their link still resolves.
const LINK_TAIL = sql`SUBSTRING_INDEX(${n.link}, '/', -1)`;
const ORPHAN = sql`(${r.notificationId} IS NULL AND (
  (${n.link} LIKE '/smartrotom/rooker/trino/%' AND NOT EXISTS (
    SELECT 1 FROM ${rookerPosts} WHERE ${rookerPosts.id} = CAST(${LINK_TAIL} AS UNSIGNED)))
  OR (${n.link} LIKE '/smartrotom/rooker/%' AND ${n.link} NOT LIKE '/smartrotom/rooker/trino/%' AND NOT EXISTS (
    SELECT 1 FROM ${rookerProfiles} WHERE ${rookerProfiles.handle} = ${LINK_TAIL}))
))`;

function kindsFor(filter: RookerInboxFilter): RookerNotificationKind[] | null {
  if (filter === 'menciones') return ['mention'];
  if (filter === 'respuestas') return ['reply'];
  return null;
}

/**
 * Rooker's slice of rotom_notifications (type 'rooker') plus its refs. All grouping,
 * filtering and counting happens in SQL; the service only shapes the answer.
 */
@Injectable()
export class RookerNotificationRefsRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  /**
   * The ref for (recipient, actor, kind, trino) if one exists. The recipient lives on the
   * notification, hence the join. A null `postId` (a follow) matches the null rows.
   */
  async findExisting(
    recipient: string,
    actor: string,
    kind: RookerNotificationKind,
    postId: number | null,
  ): Promise<number | null> {
    const rows = await this.db
      .select({ id: r.notificationId })
      .from(r)
      .innerJoin(n, eq(n.id, r.notificationId))
      .where(
        and(
          eq(n.userUuid, recipient),
          eq(r.actorUuid, actor),
          eq(r.kind, kind),
          postId === null ? isNull(r.postId) : eq(r.postId, postId),
        ),
      )
      .limit(1);
    return rows[0]?.id ?? null;
  }

  async insert(ref: NewRef): Promise<void> {
    await this.db.insert(r).values(ref);
  }

  /** One page of the inbox, grouped, newest first, plus how many groups there are. */
  async groupedInbox(
    recipient: string,
    filter: RookerInboxFilter,
    limit: number,
    offset: number,
  ): Promise<{ items: NotificationGroup[]; total: number }> {
    const kinds = kindsFor(filter);
    const where = and(
      eq(n.userUuid, recipient),
      eq(n.type, 'rooker'),
      kinds ? inArray(r.kind, kinds) : undefined,
      not(ORPHAN),
    );

    const latest = sql<Date>`MAX(${n.createdAt})`;
    const [heads, totals] = await Promise.all([
      this.db
        .select({
          repId: sql<number>`MAX(${n.id})`,
          kind: sql<RookerNotificationKind | null>`MIN(${r.kind})`,
          postId: sql<number | null>`MIN(${r.postId})`,
          createdAt: latest,
          // Per group, counted in SQL: the members themselves are capped below.
          actorCount: sql<number>`COUNT(DISTINCT ${r.actorUuid})`,
          unreadCount: sql<number>`SUM(CASE WHEN ${n.isRead} = 0 THEN 1 ELSE 0 END)`,
        })
        .from(n)
        .leftJoin(r, eq(r.notificationId, n.id))
        .where(where)
        .groupBy(GROUP_KEY)
        .orderBy(desc(latest), desc(sql`MAX(${n.id})`))
        .limit(limit)
        .offset(offset),
      this.db
        .select({ c: countDistinct(GROUP_KEY) })
        .from(n)
        .leftJoin(r, eq(r.notificationId, n.id))
        .where(where),
    ]);
    const total = Number(totals[0]?.c ?? 0);
    if (heads.length === 0) return { items: [], total };

    // Members of the groups on this page: the whole (kind, trino) set for a grouped row,
    // just the one notification for a standalone row.
    const memberFilters: SQL[] = [];
    for (const h of heads) {
      const grouped =
        (h.kind === 'reaction' || h.kind === 'retrino') && h.postId !== null;
      memberFilters.push(
        grouped
          ? and(eq(r.kind, h.kind!), eq(r.postId, Number(h.postId)))!
          : eq(n.id, Number(h.repId)),
      );
    }
    // W2: at most MAX_GROUP_IDS members per group leave the database (the window ranks each
    // group's rows, unread first), however many people reacted to one trino.
    const ranked = this.db
      .select({
        id: n.id,
        isRead: n.isRead,
        createdAt: n.createdAt,
        title: n.title,
        body: n.body,
        link: n.link,
        kind: r.kind,
        postId: r.postId,
        actorUuid: r.actorUuid,
        username: rotomUsers.username,
        handle: rookerProfiles.handle,
        displayName: rookerProfiles.displayName,
        rn: sql<number>`ROW_NUMBER() OVER (PARTITION BY ${GROUP_KEY} ORDER BY ${n.isRead} ASC, ${n.createdAt} DESC, ${n.id} DESC)`.as(
          'rn',
        ),
      })
      .from(n)
      .leftJoin(r, eq(r.notificationId, n.id))
      .leftJoin(rotomUsers, eq(rotomUsers.uuid, r.actorUuid))
      .leftJoin(rookerProfiles, eq(rookerProfiles.uuid, r.actorUuid))
      .where(
        and(
          eq(n.userUuid, recipient),
          eq(n.type, 'rooker'),
          or(...memberFilters),
        ),
      )
      .as('ranked');
    const members = await this.db
      .select()
      .from(ranked)
      .where(lte(ranked.rn, MAX_GROUP_IDS))
      .orderBy(desc(ranked.createdAt), desc(ranked.id));

    const items = heads.map((h): NotificationGroup => {
      const grouped =
        (h.kind === 'reaction' || h.kind === 'retrino') && h.postId !== null;
      const mine = members.filter((m) =>
        grouped
          ? m.kind === h.kind && m.postId === Number(h.postId)
          : m.id === Number(h.repId),
      );
      const head = mine[0];
      const actorsSeen = new Map<string, NotificationActor>();
      for (const m of mine) {
        if (m.actorUuid && !actorsSeen.has(m.actorUuid)) {
          actorsSeen.set(m.actorUuid, {
            uuid: m.actorUuid,
            username: m.username ?? '',
            handle: m.handle ?? null,
            displayName: m.displayName ?? null,
          });
        }
      }
      const unread = mine.filter((m) => !m.isRead).map((m) => m.id);
      const read = mine.filter((m) => m.isRead).map((m) => m.id);
      const legacy = h.kind === null;
      // The count comes from SQL (the member set above is capped); a standalone row is one.
      const actorCount = legacy ? 0 : Math.max(Number(h.actorCount), 1);
      return {
        kind: legacy ? 'legacy' : (h.kind as RookerNotificationKind),
        postId: h.postId === null ? null : Number(h.postId),
        actors: [...actorsSeen.values()].slice(0, MAX_GROUP_ACTORS),
        actorCount: legacy ? actorsSeen.size : actorCount,
        ids: [...unread, ...read].slice(0, MAX_GROUP_IDS),
        isRead: Number(h.unreadCount) === 0,
        createdAt: head?.createdAt ?? null,
        title: legacy ? (head?.title ?? null) : null,
        // The words of a reply or mention are the preview; reactions, retrinos and follows
        // carry only stored boilerplate, so the web builds their sentence from kind + actors.
        body:
          legacy || h.kind === 'reply' || h.kind === 'mention'
            ? (head?.body ?? null)
            : null,
        link: legacy ? (head?.link ?? null) : null,
      };
    });
    return { items, total };
  }

  /**
   * Unread Rooker rows for the badge, counted as GROUPS so it matches what the list shows
   * (forty reactions on one trino are one unread row, not forty).
   */
  async unreadCount(recipient: string): Promise<number> {
    const rows = await this.db
      .select({ c: countDistinct(GROUP_KEY) })
      .from(n)
      .leftJoin(r, eq(r.notificationId, n.id))
      .where(
        and(
          eq(n.userUuid, recipient),
          eq(n.type, 'rooker'),
          eq(n.isRead, false),
          not(ORPHAN),
        ),
      );
    return Number(rows[0]?.c ?? 0);
  }

  /**
   * Marks the caller's Rooker rows read: the given ids, or all of them when `ids` is
   * omitted. Always limited to the caller and to type 'rooker', so another app's bell row
   * (or another player's) can never be touched through here.
   */
  async markRead(recipient: string, ids?: number[]): Promise<void> {
    if (ids && ids.length === 0) return;
    await this.db
      .update(n)
      .set({ isRead: true })
      .where(
        and(
          eq(n.userUuid, recipient),
          eq(n.type, 'rooker'),
          ids ? inArray(n.id, ids) : undefined,
        ),
      );
  }
}
