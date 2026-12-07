import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, desc, eq, inArray, sql } from 'drizzle-orm';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  rotomMediaHistory,
  rotomMediaSettings,
  type MediaHistoryEntry,
} from '@/_db/schema/SmartRotomMedia';

type Provider = MediaHistoryEntry['provider'];
type ItemKind = MediaHistoryEntry['itemKind'];

export interface HistoryWrite {
  provider: Provider;
  itemKind: ItemKind;
  itemId: string;
  positionSec: number | null;
  durationSec: number | null;
}

export interface HistoryImportRow extends HistoryWrite {
  watchedAt: Date;
}

export interface HistoryListFilter {
  provider?: Provider;
  /** Only youtube videos watched between `minPercent` and `maxPercent`. */
  resumable?: { minPercent: number; maxPercent: number };
}

export interface RankingRow {
  itemId: string;
  viewers: number;
}

/** Storage for rotom_media_history. Every method is scoped to a uuid. */
@Injectable()
export class MediaHistoryRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  /** A rewatch updates position and bumps updated_at (the last-watched time). */
  async upsertRecord(uuid: string, w: HistoryWrite): Promise<void> {
    await this.db
      .insert(rotomMediaHistory)
      .values({ uuid, ...w })
      .onDuplicateKeyUpdate({
        set: {
          positionSec: w.positionSec,
          durationSec: w.durationSec,
          updatedAt: sql`CURRENT_TIMESTAMP`,
        },
      });
  }

  /**
   * Import write: created_at and updated_at come from the device. An existing
   * row keeps the greater updated_at, and takes position and duration only
   * when the imported one is newer. Position and duration are assigned first:
   * MySQL evaluates assignments left to right.
   */
  async upsertImport(uuid: string, row: HistoryImportRow): Promise<void> {
    const { watchedAt, ...w } = row;
    await this.db
      .insert(rotomMediaHistory)
      .values({ uuid, ...w, createdAt: watchedAt, updatedAt: watchedAt })
      .onDuplicateKeyUpdate({
        set: {
          positionSec: sql`IF(VALUES(updated_at) > updated_at, VALUES(position_sec), position_sec)`,
          durationSec: sql`IF(VALUES(updated_at) > updated_at, VALUES(duration_sec), duration_sec)`,
          updatedAt: sql`GREATEST(updated_at, VALUES(updated_at))`,
        },
      });
  }

  async find(
    uuid: string,
    provider: Provider,
    itemKind: ItemKind,
    itemId: string,
  ): Promise<MediaHistoryEntry | undefined> {
    const rows = await this.db
      .select()
      .from(rotomMediaHistory)
      .where(
        and(
          eq(rotomMediaHistory.uuid, uuid),
          eq(rotomMediaHistory.provider, provider),
          eq(rotomMediaHistory.itemKind, itemKind),
          eq(rotomMediaHistory.itemId, itemId),
        ),
      )
      .limit(1);
    return rows[0];
  }

  /** One row more than `limit` is read so the caller can tell hasMore. */
  list(
    uuid: string,
    filter: HistoryListFilter,
    offset: number,
    limit: number,
  ): Promise<MediaHistoryEntry[]> {
    const conditions = [eq(rotomMediaHistory.uuid, uuid)];
    if (filter.provider) {
      conditions.push(eq(rotomMediaHistory.provider, filter.provider));
    }
    if (filter.resumable) {
      conditions.push(
        eq(rotomMediaHistory.provider, 'youtube'),
        eq(rotomMediaHistory.itemKind, 'video'),
        sql`${rotomMediaHistory.durationSec} > 0`,
        sql`${rotomMediaHistory.positionSec} * 100 >= ${rotomMediaHistory.durationSec} * ${filter.resumable.minPercent}`,
        sql`${rotomMediaHistory.positionSec} * 100 <= ${rotomMediaHistory.durationSec} * ${filter.resumable.maxPercent}`,
      );
    }
    return this.db
      .select()
      .from(rotomMediaHistory)
      .where(and(...conditions))
      .orderBy(desc(rotomMediaHistory.updatedAt), desc(rotomMediaHistory.id))
      .limit(limit + 1)
      .offset(offset);
  }

  async count(uuid: string): Promise<number> {
    const [row] = await this.db
      .select({ n: count() })
      .from(rotomMediaHistory)
      .where(eq(rotomMediaHistory.uuid, uuid));
    return row?.n ?? 0;
  }

  /** Deletes the oldest rows (by updated_at) beyond `keep`. */
  async trimOldest(uuid: string, keep: number): Promise<number> {
    const surplus = (await this.count(uuid)) - keep;
    if (surplus <= 0) return 0;
    const rows = await this.db
      .select({ id: rotomMediaHistory.id })
      .from(rotomMediaHistory)
      .where(eq(rotomMediaHistory.uuid, uuid))
      .orderBy(asc(rotomMediaHistory.updatedAt), asc(rotomMediaHistory.id))
      .limit(surplus);
    if (rows.length === 0) return 0;
    await this.db.delete(rotomMediaHistory).where(
      and(
        eq(rotomMediaHistory.uuid, uuid),
        inArray(
          rotomMediaHistory.id,
          rows.map((r) => r.id),
        ),
      ),
    );
    return rows.length;
  }

  async deleteOne(
    uuid: string,
    provider: Provider,
    itemKind: ItemKind,
    itemId: string,
  ): Promise<void> {
    await this.db
      .delete(rotomMediaHistory)
      .where(
        and(
          eq(rotomMediaHistory.uuid, uuid),
          eq(rotomMediaHistory.provider, provider),
          eq(rotomMediaHistory.itemKind, itemKind),
          eq(rotomMediaHistory.itemId, itemId),
        ),
      );
  }

  async deleteAll(uuid: string, provider?: Provider): Promise<number> {
    const [res] = await this.db
      .delete(rotomMediaHistory)
      .where(
        provider
          ? and(
              eq(rotomMediaHistory.uuid, uuid),
              eq(rotomMediaHistory.provider, provider),
            )
          : eq(rotomMediaHistory.uuid, uuid),
      );
    return res.affectedRows;
  }

  /**
   * A-11: youtube videos watched in the window by at least `minViewers`
   * distinct players, most watched first. Players with history_paused are
   * excluded, including their older rows.
   */
  async weeklyRanking(opts: {
    windowDays: number;
    minViewers: number;
    limit: number;
    excludePaused: boolean;
  }): Promise<RankingRow[]> {
    const viewers = sql<number>`count(distinct ${rotomMediaHistory.uuid})`;
    const conditions = [
      eq(rotomMediaHistory.provider, 'youtube'),
      eq(rotomMediaHistory.itemKind, 'video'),
      sql`${rotomMediaHistory.updatedAt} >= NOW() - INTERVAL ${opts.windowDays} DAY`,
    ];
    if (opts.excludePaused) {
      conditions.push(
        sql`coalesce(${rotomMediaSettings.historyPaused}, false) = false`,
      );
    }
    const rows = await this.db
      .select({ itemId: rotomMediaHistory.itemId, viewers })
      .from(rotomMediaHistory)
      .leftJoin(
        rotomMediaSettings,
        eq(rotomMediaSettings.uuid, rotomMediaHistory.uuid),
      )
      .where(and(...conditions))
      .groupBy(rotomMediaHistory.itemId)
      .having(sql`${viewers} >= ${opts.minViewers}`)
      .orderBy(desc(viewers), desc(sql`max(${rotomMediaHistory.updatedAt})`))
      .limit(opts.limit);
    return rows.map((r) => ({ itemId: r.itemId, viewers: Number(r.viewers) }));
  }
}
