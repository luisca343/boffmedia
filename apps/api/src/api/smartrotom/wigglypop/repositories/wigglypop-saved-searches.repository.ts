import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, asc, eq, ne, or, isNull, sql } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  wigglypopSavedSearches,
  WigglypopSavedSearch,
} from '@/_db/schema/SmartRotomWigglypop';
import type { SavedSearchCriteria } from '../_shared/saved-search-match';

// "Not notified within the last N minutes" as a SQL predicate. N is a server constant
// (WIGGLYPOP_CONFIG), inlined as a number rather than bound.
function throttleOpen(minutes: number) {
  const m = sql.raw(String(Math.max(0, Math.floor(minutes))));
  return or(
    isNull(wigglypopSavedSearches.lastNotifiedAt),
    sql`${wigglypopSavedSearches.lastNotifiedAt} < DATE_SUB(NOW(), INTERVAL ${m} MINUTE)`,
  );
}

@Injectable()
export class WigglypopSavedSearchesRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  /** A player's own saved searches, oldest first. */
  listByOwner(uuid: string): Promise<WigglypopSavedSearch[]> {
    return this.db
      .select()
      .from(wigglypopSavedSearches)
      .where(eq(wigglypopSavedSearches.uuid, uuid))
      .orderBy(asc(wigglypopSavedSearches.id));
  }

  async countByOwner(uuid: string): Promise<number> {
    const rows = await this.db
      .select({ n: sql<number>`COUNT(*)` })
      .from(wigglypopSavedSearches)
      .where(eq(wigglypopSavedSearches.uuid, uuid));
    return Number(rows[0]?.n ?? 0);
  }

  async findOwned(
    id: number,
    uuid: string,
  ): Promise<WigglypopSavedSearch | null> {
    const rows = await this.db
      .select()
      .from(wigglypopSavedSearches)
      .where(
        and(
          eq(wigglypopSavedSearches.id, id),
          eq(wigglypopSavedSearches.uuid, uuid),
        ),
      );
    return rows[0] ?? null;
  }

  async create(
    uuid: string,
    name: string,
    criteria: SavedSearchCriteria,
    alerts: boolean,
  ): Promise<WigglypopSavedSearch> {
    const inserted = await this.db
      .insert(wigglypopSavedSearches)
      .values({ uuid, name, criteria, alerts });
    return (await this.findOwned(
      inserted[0].insertId,
      uuid,
    )) as WigglypopSavedSearch;
  }

  /** Owner-keyed patch. Returns the row, or null when it is not this player's. */
  async update(
    id: number,
    uuid: string,
    patch: { name?: string; alerts?: boolean },
  ): Promise<WigglypopSavedSearch | null> {
    const set: { name?: string; alerts?: boolean } = {};
    if (patch.name !== undefined) set.name = patch.name;
    if (patch.alerts !== undefined) set.alerts = patch.alerts;
    if (Object.keys(set).length > 0) {
      await this.db
        .update(wigglypopSavedSearches)
        .set(set)
        .where(
          and(
            eq(wigglypopSavedSearches.id, id),
            eq(wigglypopSavedSearches.uuid, uuid),
          ),
        );
    }
    return this.findOwned(id, uuid);
  }

  /** Owner-keyed delete. True when a row of this player's went away. */
  async deleteOwned(id: number, uuid: string): Promise<boolean> {
    const res = await this.db
      .delete(wigglypopSavedSearches)
      .where(
        and(
          eq(wigglypopSavedSearches.id, id),
          eq(wigglypopSavedSearches.uuid, uuid),
        ),
      );
    return res[0].affectedRows > 0;
  }

  /**
   * The one candidate read of the alert path: searches with alerts on, not the seller's own,
   * past their throttle window, and whose kind (when set) equals the listing's. Everything
   * else is matched in process.
   */
  listAlertCandidates(
    sellerUuid: string,
    kind: string,
    throttleMinutes: number,
  ): Promise<WigglypopSavedSearch[]> {
    return this.db
      .select()
      .from(wigglypopSavedSearches)
      .where(
        and(
          eq(wigglypopSavedSearches.alerts, true),
          ne(wigglypopSavedSearches.uuid, sellerUuid),
          throttleOpen(throttleMinutes),
          sql`(JSON_EXTRACT(${wigglypopSavedSearches.criteria}, '$.kind') IS NULL OR JSON_UNQUOTE(JSON_EXTRACT(${wigglypopSavedSearches.criteria}, '$.kind')) = ${kind})`,
        ),
      );
  }

  /**
   * Claims the right to notify: one conditional UPDATE stamps last_notified_at, and only the
   * caller that changed the row (true) may send. Two creates racing for the same search cannot
   * both win; alerts switched off in between also loses.
   */
  async claimAlert(id: number, throttleMinutes: number): Promise<boolean> {
    const res = await this.db
      .update(wigglypopSavedSearches)
      .set({ lastNotifiedAt: sql`NOW()` })
      .where(
        and(
          eq(wigglypopSavedSearches.id, id),
          eq(wigglypopSavedSearches.alerts, true),
          throttleOpen(throttleMinutes),
        ),
      );
    return res[0].affectedRows === 1;
  }
}
