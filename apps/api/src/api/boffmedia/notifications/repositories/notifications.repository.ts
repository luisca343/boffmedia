import { DevInboxReader } from './dev-inbox-reader';
import { ReadBatch, WorkSlots } from '@api/_utils/read-batch';
import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  boffMediaNotifications,
  boffMediaNotificationPreferences,
} from '@/_db/schema/BoffMediaNotifications';
import { boffMediaUsers } from '@/_db/schema/BoffMedia';

export type NotificationRow = Omit<
  typeof boffMediaNotifications.$inferSelect,
  'dedupeKey' | 'createdAt' | 'readAt'
> & { createdAt: string; readAt: string | null };
export type NewNotification = typeof boffMediaNotifications.$inferInsert;

const BROADCAST_CHUNK_SIZE = 500;

@Injectable()
export class NotificationsRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
    private readonly inboxReader?: DevInboxReader,
  ) {}

  // One indexed top-N per recipient. A shared LIMIT would starve quiet inboxes.
  private readonly inboxes = new ReadBatch<
    { userId: number; limit: number },
    NotificationRow[]
  >(
    async (requests) => {
      const table = boffMediaNotifications;
      const limits = new Map<number, number>();
      for (const { userId, limit } of requests)
        limits.set(userId, Math.max(limits.get(userId) ?? 0, limit));
      // Keep an indexed per-user LIMIT even for very large histories. Build
      // the common SQL once per batch instead of compiling N select builders.
      const projection = sql`select id, user_id as userId, type, title, body, link,
      unix_timestamp(read_at) as readAt, unix_timestamp(created_at) as createdAt
      from ${table}`;
      const queries = Array.from(
        limits,
        ([id, limit]) => sql`(${projection}
      where user_id = ${id} order by created_at desc, id desc limit ${limit})`,
      );
      const query = sql.join(queries, sql` union all `);
      const [result] = await (this.inboxReader?.read(query) ??
        this.db.execute(query));
      type WireRow = Omit<NotificationRow, 'createdAt' | 'readAt'> & {
        createdAt: number;
        readAt: number | null;
      };
      const rows = result as unknown as WireRow[];
      // Many notifications in one wave share the same timestamp. Convert
      // each distinct second once. Nothing is retained across SQL reads.
      const dates = new Map<number, string>();
      const iso = (seconds: number) => {
        let value = dates.get(seconds);
        if (value === undefined) {
          value = new Date(seconds * 1000).toISOString();
          dates.set(seconds, value);
        }
        return value;
      };
      const groups = new Map<number, NotificationRow[]>();
      for (const raw of rows) {
        const row: NotificationRow = {
          id: raw.id,
          userId: raw.userId,
          type: raw.type,
          title: raw.title,
          body: raw.body,
          link: raw.link,
          createdAt: iso(raw.createdAt),
          readAt: raw.readAt == null ? null : iso(raw.readAt),
        };
        const bucket = groups.get(row.userId);
        if (bucket) bucket.push(row);
        else groups.set(row.userId, [row]);
      }
      for (const bucket of groups.values())
        bucket.sort((a, b) =>
          a.createdAt === b.createdAt
            ? b.id - a.id
            : a.createdAt < b.createdAt
              ? 1
              : -1,
        );
      return requests.map(
        ({ userId, limit }) => groups.get(userId)?.slice(0, limit) ?? [],
      );
    },
    // Match the session-version batch size. A 512-reader burst can use
    // four inbox queries alongside four checks on the ten-connection pool.
    128,
    new WorkSlots(4),
    25,
  );
  async findByUser(userId: number, limit: number) {
    return this.inboxes.get({ userId, limit });
  }
  private readonly unread = new ReadBatch<number, number>(async (ids) => {
    const t = boffMediaNotifications;
    const rows = await this.db
      .select({ id: t.userId, count: sql<number>`COUNT(*)` })
      .from(t)
      .where(and(inArray(t.userId, ids), isNull(t.readAt)))
      .groupBy(t.userId);
    const counts = new Map(rows.map((r) => [r.id, Number(r.count)]));
    return ids.map((id) => counts.get(id) ?? 0);
  });
  async countUnread(userId: number) {
    return this.unread.get(userId);
  }

  /**
   * Every write below is scoped by `userId` as well as by id. That pairing is
   * the authorization check, not a convenience: without it a caller could pass
   * any notification id and act on somebody else's row.
   */
  async markRead(userId: number, id: number): Promise<void> {
    await this.db
      .update(boffMediaNotifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(boffMediaNotifications.id, id),
          eq(boffMediaNotifications.userId, userId),
          isNull(boffMediaNotifications.readAt),
        ),
      );
  }

  async markAllRead(userId: number): Promise<void> {
    await this.db
      .update(boffMediaNotifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(boffMediaNotifications.userId, userId),
          isNull(boffMediaNotifications.readAt),
        ),
      );
  }

  async remove(userId: number, id: number): Promise<void> {
    await this.db
      .delete(boffMediaNotifications)
      .where(
        and(
          eq(boffMediaNotifications.id, id),
          eq(boffMediaNotifications.userId, userId),
        ),
      );
  }

  async clear(userId: number): Promise<void> {
    await this.db
      .delete(boffMediaNotifications)
      .where(eq(boffMediaNotifications.userId, userId));
  }

  // Each outbox job carries a stable key. A dispatcher retry must preserve readAt.
  async insertTournamentNotices(rows: NewNotification[]): Promise<void> {
    if (!rows.length) return;
    const prefs = boffMediaNotificationPreferences;
    const muted = await this.db
      .select({ id: prefs.userId })
      .from(prefs)
      .where(
        and(
          eq(prefs.type, 'tournament'),
          eq(prefs.isMuted, true),
          inArray(
            prefs.userId,
            rows.map((r) => r.userId),
          ),
        ),
      );
    const blocked = new Set(muted.map((p) => p.id));
    const active = rows.filter((r) => !blocked.has(r.userId));
    if (active.length)
      await this.db
        .insert(boffMediaNotifications)
        .values(active)
        .onDuplicateKeyUpdate({
          set: {
            title: sql`values(title)`,
            body: sql`values(body)`,
            link: sql`values(link)`,
          },
        });
  }

  async insert(row: NewNotification): Promise<void> {
    await this.db.insert(boffMediaNotifications).values(row);
  }

  /**
   * Insert, or refresh the existing row carrying the same dedupeKey.
   *
   * `readAt` is deliberately absent from the update set: a redelivered producer
   * must not mark something the user has already read as unread again.
   */
  async upsertByDedupeKey(row: NewNotification): Promise<void> {
    await this.db
      .insert(boffMediaNotifications)
      .values(row)
      .onDuplicateKeyUpdate({
        set: {
          title: row.title,
          body: row.body ?? null,
          link: row.link ?? null,
        },
      });
  }

  async findAllUserIds(): Promise<number[]> {
    const users = await this.db
      .select({ id: boffMediaUsers.id })
      .from(boffMediaUsers);
    return users.map((u) => u.id);
  }

  /** One row per user, chunked so a large user base does not blow the statement size. */
  async insertBroadcast(
    userIds: number[],
    base: Omit<NewNotification, 'userId'>,
  ): Promise<void> {
    for (let i = 0; i < userIds.length; i += BROADCAST_CHUNK_SIZE) {
      const chunk = userIds.slice(i, i + BROADCAST_CHUNK_SIZE);
      await this.db
        .insert(boffMediaNotifications)
        .values(chunk.map((id) => ({ ...base, userId: id })));
    }
  }
}
