import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  like,
  lte,
  or,
  sql,
} from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  wigglypopCatalogItems,
  wigglypopListingItems,
  wigglypopListingMons,
  wigglypopListings,
  wigglypopMonCustody,
  wigglypopOffers,
  wigglypopOrderLines,
  wigglypopOrders,
  wigglypopWatchlist,
  wigglypopSessions,
  WigglypopCatalogItem,
  WigglypopListing,
  WigglypopListingItem,
  WigglypopListingMon,
  WigglypopSession,
} from '@/_db/schema/SmartRotomWigglypop';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import { ListListingsQueryDto } from '../dto/wigglypop.dto';
import { IV_TOTAL_MAX } from '../services/wigglypop-valuation.service';

export interface ListingWithContents extends WigglypopListing {
  mons: WigglypopListingMon[];
  items: WigglypopListingItem[];
  // Both are COUNTs, never cached columns, and both are 0 (never null) when there is nothing to
  // count. They are hydrated with one grouped query each across the whole page — a per-card
  // count would fire 2 extra round trips per listing on a 24-card feed.
  watchers: number;
  offers: number;
}

// The sum of a mon's six IVs, computed in SQL over the JSON array — there is no numeric column
// to sort or filter on. Used by both `perfectOnly` and the `iv` sort.
const IV_SUM_SQL = sql`(
  COALESCE(JSON_EXTRACT(${wigglypopListingMons.ivs}, '$[0]'), 0) +
  COALESCE(JSON_EXTRACT(${wigglypopListingMons.ivs}, '$[1]'), 0) +
  COALESCE(JSON_EXTRACT(${wigglypopListingMons.ivs}, '$[2]'), 0) +
  COALESCE(JSON_EXTRACT(${wigglypopListingMons.ivs}, '$[3]'), 0) +
  COALESCE(JSON_EXTRACT(${wigglypopListingMons.ivs}, '$[4]'), 0) +
  COALESCE(JSON_EXTRACT(${wigglypopListingMons.ivs}, '$[5]'), 0)
)`;

type Db = MySql2Database<Record<string, never>>;
/** The transaction handle drizzle passes to `db.transaction(async (tx) => ...)`. */
export type DbTx = Parameters<Parameters<Db['transaction']>[0]>[0];

/** The tabs of the seller's own board (GET puesto). `activos` includes reservado: still theirs. */
export const PUESTO_TABS = [
  'activos',
  'pausados',
  'vendidos',
  'todos',
] as const;
export type PuestoTab = (typeof PUESTO_TABS)[number];

const PUESTO_TAB_STATUSES: Record<PuestoTab, readonly string[] | null> = {
  activos: ['activo', 'reservado'],
  pausados: ['pausado'],
  vendidos: ['vendido'],
  todos: null,
};

export interface PuestoCounts {
  activos: number;
  pausados: number;
  vendidos: number;
  todos: number;
}

export interface PuestoKpis {
  enVenta: number;
  vendidoMes: number;
  valoracion: number;
  porCobrar: number;
}

/** Extra columns a transition may write together with the status (a sale records its price). */
export type ListingTransitionFields = Partial<
  Pick<WigglypopListing, 'soldAt' | 'soldFor' | 'soldOrderId'>
>;

/**
 * THE way a listing changes status, and the only place that may release a Pokémon's custody
 * lock (D12, defects b/b2).
 *
 * One conditional UPDATE: it only moves a listing that is currently in one of `from`, so two
 * racing callers cannot both win and a stale caller cannot resurrect a listing someone else
 * has since sold. When `to` is cancelado or vendido the listing's lock rows are deleted in the
 * same transaction, because from there the Pokémon is either gone or free; going back to
 * `activo` NEVER touches the lock, because the listing still holds the Pokémon and relisting
 * it elsewhere must stay blocked. Returns the rows moved (0 = refused, nothing deleted).
 *
 * Pass the caller's `tx` to join its transaction; without one the update and the delete get
 * their own.
 */
export async function transitionListingStatus(
  db: Db,
  tx: DbTx | undefined,
  listingId: number,
  from: readonly string[],
  to: string,
  fields: ListingTransitionFields = {},
): Promise<number> {
  const releasesLock = to === 'cancelado' || to === 'vendido';
  const run = async (exec: DbTx): Promise<number> => {
    const [result] = await exec
      .update(wigglypopListings)
      .set({ status: to, ...fields })
      .where(
        and(
          eq(wigglypopListings.id, listingId),
          inArray(wigglypopListings.status, [...from]),
        ),
      );
    const moved = result.affectedRows;
    if (moved > 0 && releasesLock) {
      await exec
        .delete(wigglypopMonCustody)
        .where(eq(wigglypopMonCustody.listingId, listingId));
    }
    return moved;
  };
  if (tx) return run(tx);
  return db.transaction(run);
}

@Injectable()
export class WigglypopListingsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  /**
   * Hydrates a set of listings with their mons, items, watcher count and pending-offer count —
   * four batched queries for the whole page, never one per listing. A 24-card browse page must
   * cost 5 round trips, not 97.
   */
  private async withContents(
    listings: WigglypopListing[],
  ): Promise<ListingWithContents[]> {
    if (listings.length === 0) return [];
    const ids = listings.map((l) => l.id);

    const [mons, items, watchers, offers] = await Promise.all([
      this.db
        .select()
        .from(wigglypopListingMons)
        .where(inArray(wigglypopListingMons.listingId, ids)),
      this.db
        .select()
        .from(wigglypopListingItems)
        .where(inArray(wigglypopListingItems.listingId, ids)),
      this.db
        .select({
          listingId: wigglypopWatchlist.listingId,
          total: sql<number>`count(*)`,
        })
        .from(wigglypopWatchlist)
        .where(inArray(wigglypopWatchlist.listingId, ids))
        .groupBy(wigglypopWatchlist.listingId),
      this.db
        .select({
          listingId: wigglypopOffers.listingId,
          total: sql<number>`count(*)`,
        })
        .from(wigglypopOffers)
        .where(
          and(
            inArray(wigglypopOffers.listingId, ids),
            eq(wigglypopOffers.status, 'pendiente'),
          ),
        )
        .groupBy(wigglypopOffers.listingId),
    ]);

    const monsBy = new Map<number, WigglypopListingMon[]>();
    for (const m of mons) {
      const bucket = monsBy.get(m.listingId) ?? [];
      bucket.push(m);
      monsBy.set(m.listingId, bucket);
    }
    const itemsBy = new Map<number, WigglypopListingItem[]>();
    for (const i of items) {
      const bucket = itemsBy.get(i.listingId) ?? [];
      bucket.push(i);
      itemsBy.set(i.listingId, bucket);
    }

    // A listing nobody watches has no row in the grouped result at all — it counts 0, not null.
    const watchersBy = new Map(
      watchers.map((w) => [w.listingId, Number(w.total)]),
    );
    const offersBy = new Map(offers.map((o) => [o.listingId, Number(o.total)]));

    return listings.map((l) => ({
      ...l,
      mons: monsBy.get(l.id) ?? [],
      items: itemsBy.get(l.id) ?? [],
      watchers: watchersBy.get(l.id) ?? 0,
      offers: offersBy.get(l.id) ?? 0,
    }));
  }

  async search(
    query: ListListingsQueryDto,
  ): Promise<{ items: ListingWithContents[]; total: number }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 24;

    // The mon-shaped filters (rarity, shiny, legendary, perfect) live on the CHILD table, so
    // they are applied as an EXISTS subquery rather than a join — a bundle with 3 mons must
    // count once, not three times, and a join would duplicate its row into the page.
    const monConditions = [
      query.rarities?.length
        ? inArray(wigglypopListingMons.rarity, query.rarities)
        : undefined,
      query.shinyOnly ? eq(wigglypopListingMons.shiny, true) : undefined,
      query.legendaryOnly
        ? eq(wigglypopListingMons.legendary, true)
        : undefined,
      // "Perfect" means a flawless 6IV.
      query.perfectOnly ? sql`${IV_SUM_SQL} = ${IV_TOTAL_MAX}` : undefined,
      // A mon matches a type filter when EITHER of its types is in the list. Rows listed before
      // the backfill have NULL types and never match; items have no mon row and never match.
      query.types?.length
        ? or(
            inArray(wigglypopListingMons.type1, query.types),
            inArray(wigglypopListingMons.type2, query.types),
          )
        : undefined,
    ].filter((c) => c !== undefined);

    const monExists =
      monConditions.length > 0
        ? sql`EXISTS (SELECT 1 FROM ${wigglypopListingMons} WHERE ${wigglypopListingMons.listingId} = ${wigglypopListings.id} AND ${and(...monConditions)})`
        : undefined;

    // `search` matches the listing title OR any contained species / item name — a player
    // typing "garchomp" expects the bundle containing one to come back too.
    const searchTerm = query.search?.trim();
    const searchWhere = searchTerm
      ? or(
          like(wigglypopListings.title, `%${searchTerm}%`),
          sql`EXISTS (SELECT 1 FROM ${wigglypopListingMons} WHERE ${wigglypopListingMons.listingId} = ${wigglypopListings.id} AND ${wigglypopListingMons.species} LIKE ${`%${searchTerm}%`})`,
          sql`EXISTS (SELECT 1 FROM ${wigglypopListingItems} WHERE ${wigglypopListingItems.listingId} = ${wigglypopListings.id} AND ${wigglypopListingItems.itemName} LIKE ${`%${searchTerm}%`})`,
        )
      : undefined;

    // `statuses` (already clamped by the service on the public route) wins over the single
    // legacy `status`; with neither, the board shows what is for sale.
    // `ids` (the Cesta reading its lines) is a lookup by key: it carries every status.
    const statusWhere = query.ids?.length
      ? undefined
      : query.statuses?.length
        ? inArray(wigglypopListings.status, query.statuses)
        : eq(wigglypopListings.status, query.status ?? 'activo');

    const conditions = [
      statusWhere,
      query.ids?.length ? inArray(wigglypopListings.id, query.ids) : undefined,
      query.sellerUuid
        ? eq(wigglypopListings.sellerUuid, query.sellerUuid)
        : undefined,
      query.kind ? eq(wigglypopListings.kind, query.kind) : undefined,
      query.format ? eq(wigglypopListings.format, query.format) : undefined,
      query.priceMin !== undefined
        ? gte(wigglypopListings.price, query.priceMin)
        : undefined,
      query.priceMax !== undefined
        ? lte(wigglypopListings.price, query.priceMax)
        : undefined,
      searchWhere,
      monExists,
    ].filter((c) => c !== undefined);

    const where = and(...conditions);

    // The feed's dropdown sends hyphenated names (`price-asc`); the underscore forms are kept
    // as aliases so nothing already calling the API breaks.
    const orderBy = (() => {
      switch (query.sort) {
        case 'price-asc':
        case 'price_asc':
          return asc(wigglypopListings.price);

        case 'price-desc':
        case 'price_desc':
          return desc(wigglypopListings.price);

        // Best mon first. A listing's IV score is the BEST mon in it (a bundle is as good as
        // its star), and a listing with no mons at all — an items lot — has no IV score and
        // sorts last rather than sorting as if it were 0IV.
        case 'iv':
          return sql`(
            SELECT MAX(${IV_SUM_SQL})
            FROM ${wigglypopListingMons}
            WHERE ${wigglypopListingMons.listingId} = ${wigglypopListings.id}
          ) IS NULL, (
            SELECT MAX(${IV_SUM_SQL})
            FROM ${wigglypopListingMons}
            WHERE ${wigglypopListingMons.listingId} = ${wigglypopListings.id}
          ) DESC`;

        // Auctions closing soonest first. A non-auction has no endsAt, and MySQL sorts NULLs
        // FIRST on ASC — so they are explicitly pushed to the back and the auctions lead.
        case 'ending':
          return sql`${wigglypopListings.endsAt} IS NULL, ${wigglypopListings.endsAt} ASC`;

        case 'value':
          return desc(wigglypopListings.value);

        // `relevance` only means anything alongside a search term. With one, a title hit
        // outranks a hit that only matched a contained species/item; without one there is
        // nothing to be relevant TO, so it degrades to `recent` rather than pretending.
        case 'relevance':
          return searchTerm
            ? sql`${wigglypopListings.title} LIKE ${`%${searchTerm}%`} DESC, ${wigglypopListings.createdAt} DESC`
            : desc(wigglypopListings.createdAt);

        case 'recent':
        default:
          return desc(wigglypopListings.createdAt);
      }
    })();

    const [rows, totalRows] = await Promise.all([
      this.db
        .select()
        .from(wigglypopListings)
        .where(where)
        // Every sort ends on id DESC so equal keys (same price, same second) page stably.
        .orderBy(orderBy, desc(wigglypopListings.id))
        .limit(limit)
        .offset((page - 1) * limit),
      this.db
        .select({ total: sql<number>`count(*)` })
        .from(wigglypopListings)
        .where(where),
    ]);

    return {
      items: await this.withContents(rows),
      total: Number(totalRows[0]?.total ?? 0),
    };
  }

  // ─── Mi puesto (the seller's own board) ──────────────────────────────────────
  // Every read below is keyed by the uuid the controller took from the session; none of them
  // accepts a uuid from a path or a body.

  /** One page of the seller's own listings, any status the tab covers, newest edit first. */
  async puestoPage(
    sellerUuid: string,
    tab: PuestoTab,
    page: number,
    limit: number,
  ): Promise<{ items: ListingWithContents[]; total: number }> {
    const statuses = PUESTO_TAB_STATUSES[tab];
    const where = and(
      eq(wigglypopListings.sellerUuid, sellerUuid),
      statuses ? inArray(wigglypopListings.status, [...statuses]) : undefined,
    );
    const [rows, totalRows] = await Promise.all([
      this.db
        .select()
        .from(wigglypopListings)
        .where(where)
        .orderBy(desc(wigglypopListings.updatedAt), desc(wigglypopListings.id))
        .limit(limit)
        .offset((page - 1) * limit),
      this.db
        .select({ total: sql<number>`count(*)` })
        .from(wigglypopListings)
        .where(where),
    ]);
    return {
      items: await this.withContents(rows),
      total: Number(totalRows[0]?.total ?? 0),
    };
  }

  /** Listings per tab for one seller, from a single grouped read. */
  async puestoCounts(sellerUuid: string): Promise<PuestoCounts> {
    const rows = await this.db
      .select({
        status: wigglypopListings.status,
        total: sql<number>`count(*)`,
      })
      .from(wigglypopListings)
      .where(eq(wigglypopListings.sellerUuid, sellerUuid))
      .groupBy(wigglypopListings.status);
    const by = new Map(rows.map((r) => [r.status, Number(r.total)]));
    const sum = (statuses: readonly string[]) =>
      statuses.reduce((acc, st) => acc + (by.get(st) ?? 0), 0);
    return {
      activos: sum(PUESTO_TAB_STATUSES.activos!),
      pausados: sum(PUESTO_TAB_STATUSES.pausados!),
      vendidos: sum(PUESTO_TAB_STATUSES.vendidos!),
      todos: [...by.values()].reduce((acc, n) => acc + n, 0),
    };
  }

  /**
   * The four numbers on top of Mi puesto.
   *  - enVenta: listings in `activo`.
   *  - vendidoMes: this seller's lines of `completado` orders paid out in the current calendar
   *    month (server time).
   *  - valoracion: the tasación of every Pokémon in their `activo` listings.
   *  - porCobrar: their lines whose order is still in escrow, transferido or revision.
   */
  async puestoKpis(sellerUuid: string, now: Date): Promise<PuestoKpis> {
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const [enVenta, vendidoMes, valoracion, porCobrar] = await Promise.all([
      this.db
        .select({ total: sql<number>`count(*)` })
        .from(wigglypopListings)
        .where(
          and(
            eq(wigglypopListings.sellerUuid, sellerUuid),
            eq(wigglypopListings.status, 'activo'),
          ),
        ),
      this.db
        .select({
          total: sql<number>`COALESCE(SUM(${wigglypopOrderLines.lineTotal}), 0)`,
        })
        .from(wigglypopOrderLines)
        .innerJoin(
          wigglypopOrders,
          eq(wigglypopOrders.id, wigglypopOrderLines.orderId),
        )
        .where(
          and(
            eq(wigglypopOrderLines.sellerUuid, sellerUuid),
            eq(wigglypopOrders.status, 'completado'),
            gte(wigglypopOrderLines.confirmedAt, monthStart),
            sql`${wigglypopOrderLines.confirmedAt} < ${nextMonth}`,
          ),
        ),
      this.db
        .select({
          total: sql<number>`COALESCE(SUM(${wigglypopListingMons.value}), 0)`,
        })
        .from(wigglypopListingMons)
        .innerJoin(
          wigglypopListings,
          eq(wigglypopListings.id, wigglypopListingMons.listingId),
        )
        .where(
          and(
            eq(wigglypopListings.sellerUuid, sellerUuid),
            eq(wigglypopListings.status, 'activo'),
          ),
        ),
      this.db
        .select({
          total: sql<number>`COALESCE(SUM(${wigglypopOrderLines.lineTotal}), 0)`,
        })
        .from(wigglypopOrderLines)
        .innerJoin(
          wigglypopOrders,
          eq(wigglypopOrders.id, wigglypopOrderLines.orderId),
        )
        .where(
          and(
            eq(wigglypopOrderLines.sellerUuid, sellerUuid),
            inArray(wigglypopOrders.status, [
              'escrow',
              'transferido',
              'revision',
            ]),
          ),
        ),
    ]);

    return {
      enVenta: Number(enVenta[0]?.total ?? 0),
      vendidoMes: Number(vendidoMes[0]?.total ?? 0),
      valoracion: Number(valoracion[0]?.total ?? 0),
      porCobrar: Number(porCobrar[0]?.total ?? 0),
    };
  }

  async findById(id: number): Promise<ListingWithContents | null> {
    const rows = await this.db
      .select()
      .from(wigglypopListings)
      .where(eq(wigglypopListings.id, id));
    if (rows.length === 0) return null;
    const [hydrated] = await this.withContents(rows);
    return hydrated;
  }

  async findManyByIds(ids: number[]): Promise<ListingWithContents[]> {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select()
      .from(wigglypopListings)
      .where(inArray(wigglypopListings.id, ids));
    return this.withContents(rows);
  }

  async incrementViews(id: number): Promise<void> {
    await this.db
      .update(wigglypopListings)
      .set({ views: sql`${wigglypopListings.views} + 1` })
      .where(eq(wigglypopListings.id, id));
  }

  async create(
    listing: {
      code: string;
      sellerUuid: string;
      kind: string;
      format: string;
      title: string;
      note?: string | null;
      price: number;
      value: number;
      escrow?: boolean;
      endsAt?: Date | null;
      minIncrement?: number;
      buyNow?: number | null;
      wants?: string[] | null;
      tradePlus?: boolean;
    },
    mons: Array<Omit<WigglypopListingMon, 'id' | 'listingId'>>,
    items: Array<Omit<WigglypopListingItem, 'id' | 'listingId'>>,
  ): Promise<ListingWithContents> {
    const inserted = await this.db.insert(wigglypopListings).values({
      code: listing.code,
      sellerUuid: listing.sellerUuid,
      kind: listing.kind,
      format: listing.format,
      title: listing.title,
      note: listing.note,
      price: listing.price,
      value: listing.value,
      escrow: listing.escrow ?? true,
      currentBid: listing.format === 'auction' ? listing.price : 0,
      startsAt: listing.format === 'auction' ? new Date() : null,
      endsAt: listing.endsAt ?? null,
      minIncrement: listing.minIncrement ?? 50,
      buyNow: listing.buyNow ?? null,
      wants: listing.wants ?? null,
      tradePlus: listing.tradePlus ?? false,
    });
    const listingId = inserted[0].insertId;

    if (mons.length > 0) {
      await this.db
        .insert(wigglypopListingMons)
        .values(mons.map((m) => ({ ...m, listingId })));
    }
    if (items.length > 0) {
      await this.db
        .insert(wigglypopListingItems)
        .values(items.map((i) => ({ ...i, listingId })));
    }

    return (await this.findById(listingId)) as ListingWithContents;
  }

  async update(
    id: number,
    data: Partial<{ price: number; note: string; status: string }>,
  ): Promise<ListingWithContents | null> {
    const set: Record<string, unknown> = {};
    if (data.price !== undefined) set.price = data.price;
    if (data.note !== undefined) set.note = data.note;
    if (data.status !== undefined) set.status = data.status;
    if (Object.keys(set).length > 0) {
      await this.db
        .update(wigglypopListings)
        .set(set)
        .where(eq(wigglypopListings.id, id));
    }
    return this.findById(id);
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.db
      .delete(wigglypopListings)
      .where(eq(wigglypopListings.id, id));
    return result[0].affectedRows > 0;
  }

  /**
   * The one conditional status change (see transitionListingStatus). Prefer it to any direct
   * status write: it is what keeps the custody lock in step with the status.
   */
  async transition(
    listingId: number,
    from: readonly string[],
    to: string,
    tx?: DbTx,
    fields?: ListingTransitionFields,
  ): Promise<number> {
    return transitionListingStatus(this.db, tx, listingId, from, to, fields);
  }

  /** Auctions that are live, have an end time, and are past it. Drives the closer cron. */
  async findExpiredAuctions(now: Date): Promise<WigglypopListing[]> {
    return this.db
      .select()
      .from(wigglypopListings)
      .where(
        and(
          eq(wigglypopListings.status, 'activo'),
          eq(wigglypopListings.format, 'auction'),
          sql`${wigglypopListings.endsAt} IS NOT NULL`,
          lte(wigglypopListings.endsAt, now),
        ),
      );
  }

  async countActiveBySeller(sellerUuid: string): Promise<number> {
    const rows = await this.db
      .select({ total: sql<number>`count(*)` })
      .from(wigglypopListings)
      .where(
        and(
          eq(wigglypopListings.sellerUuid, sellerUuid),
          eq(wigglypopListings.status, 'activo'),
        ),
      );
    return Number(rows[0]?.total ?? 0);
  }

  async bumpBid(id: number, amount: number): Promise<void> {
    await this.db
      .update(wigglypopListings)
      .set({
        currentBid: amount,
        bids: sql`${wigglypopListings.bids} + 1`,
      })
      .where(eq(wigglypopListings.id, id));
  }

  // ─── Item catalog ───────────────────────────────────────────────────────────

  async findCatalogEntries(ids: string[]): Promise<WigglypopCatalogItem[]> {
    if (ids.length === 0) return [];
    return this.db
      .select()
      .from(wigglypopCatalogItems)
      .where(inArray(wigglypopCatalogItems.id, ids));
  }

  /**
   * The whole catalogue. It backs the sell flow's item picker: the game server exposes no way
   * to read a player's bag, so a seller DECLARES what they are selling by picking from this
   * list rather than from a real inventory.
   */
  async listCatalog(): Promise<WigglypopCatalogItem[]> {
    return this.db
      .select()
      .from(wigglypopCatalogItems)
      .orderBy(
        asc(wigglypopCatalogItems.category),
        asc(wigglypopCatalogItems.name),
      );
  }

  // ─── Derived data ───────────────────────────────────────────────────────────

  /**
   * The price history of a species: what people ACTUALLY paid, oldest first. Derived from
   * completed order lines joined back to the mon that was in them — there is no price-history
   * table, and there must not be one, because a fabricated series is worse than no series.
   * The caller returns [] when there are fewer than 2 real sales.
   */
  async findSalePricesByDex(dex: number): Promise<number[]> {
    // Built on the schema objects, not a raw-SQL string: hardcoded table names
    // here silently survive a rename and only fail at runtime.
    const rows = await this.db
      .select({
        unitPrice: wigglypopOrderLines.unitPrice,
        confirmedAt: wigglypopOrderLines.confirmedAt,
      })
      .from(wigglypopOrderLines)
      .innerJoin(
        wigglypopListingMons,
        eq(wigglypopListingMons.listingId, wigglypopOrderLines.listingId),
      )
      .where(
        and(
          eq(wigglypopListingMons.dex, dex),
          eq(wigglypopOrderLines.deliveryStatus, 'confirmado'),
          isNotNull(wigglypopOrderLines.confirmedAt),
        ),
      )
      .orderBy(asc(wigglypopOrderLines.confirmedAt));

    return rows.map((r) => Number(r.unitPrice));
  }

  async findSellerUsername(uuid: string): Promise<string | null> {
    const rows = await this.db
      .select({ username: rotomUsers.username })
      .from(rotomUsers)
      .where(eq(rotomUsers.uuid, uuid));
    return rows[0]?.username ?? null;
  }

  /**
   * Batched form of `findSellerUsername`: one `inArray` query for a whole page of
   * sellers/reviewers instead of one round-trip each. A uuid with no matching user is
   * simply absent from the map — callers resolve that to `null`.
   */
  async findUsernamesByUuids(
    uuids: string[],
  ): Promise<Map<string, string | null>> {
    const names = new Map<string, string | null>();
    if (uuids.length === 0) return names;
    const rows = await this.db
      .select({
        uuid: rotomUsers.uuid,
        username: rotomUsers.username,
      })
      .from(rotomUsers)
      .where(inArray(rotomUsers.uuid, uuids));
    for (const r of rows) names.set(r.uuid, r.username ?? null);
    return names;
  }

  // ─── Custody locks ──────────────────────────────────────────────────────────

  /**
   * Checks if a Pokémon (identified by seller + key) is already locked by another listing.
   * Returns the listing ID that holds the lock, or null if the mon is unlocked.
   */
  async findCustodyLock(
    sellerUuid: string,
    pokemonKey: string,
  ): Promise<number | null> {
    const rows = await this.db
      .select({ listingId: wigglypopMonCustody.listingId })
      .from(wigglypopMonCustody)
      .where(
        and(
          eq(wigglypopMonCustody.sellerUuid, sellerUuid),
          eq(wigglypopMonCustody.pokemonKey, pokemonKey),
        ),
      );
    return rows[0]?.listingId ?? null;
  }

  /**
   * Locks a Pokémon (seller + key) to the given listing. Throws if already locked.
   * The unique constraint on (seller_uuid, pokemon_key) enforces that only one
   * listing can hold the lock.
   */
  async lockMon(
    sellerUuid: string,
    pokemonKey: string,
    listingId: number,
  ): Promise<void> {
    try {
      await this.db.insert(wigglypopMonCustody).values({
        sellerUuid,
        pokemonKey,
        listingId,
      });
    } catch (error: any) {
      // MySQL error 1062 = duplicate key (unique constraint violation)
      if (error?.code === 'ER_DUP_ENTRY') {
        throw new Error('This Pokémon is already listed');
      }
      throw error;
    }
  }

  /**
   * Releases the custody lock for all mons in a listing.
   * Called when a listing is cancelled or completed.
   */
  async releaseCustodyByListing(listingId: number): Promise<void> {
    await this.db
      .delete(wigglypopMonCustody)
      .where(eq(wigglypopMonCustody.listingId, listingId));
  }

  // ─── Session Guard (S12) ────────────────────────────────────────────────────

  /**
   * Records an active game session for a UUID. Used to detect concurrent custody operations.
   * Returns the session record.
   */
  async recordSession(
    uuid: string,
    sessionId: string,
  ): Promise<WigglypopSession> {
    await this.db
      .insert(wigglypopSessions)
      .values({
        uuid,
        sessionId,
      })
      .$returningId();

    const row = await this.db
      .select()
      .from(wigglypopSessions)
      .where(
        and(
          eq(wigglypopSessions.uuid, uuid),
          eq(wigglypopSessions.sessionId, sessionId),
        ),
      )
      .limit(1);

    return row[0]!;
  }

  /**
   * Counts distinct active sessions for a UUID (created in the last 30 minutes).
   * Used to detect concurrent custody operations for the same player.
   */
  async countActiveSessions(uuid: string): Promise<number> {
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
    const rows = await this.db
      .select({
        count: sql<number>`count(distinct ${wigglypopSessions.sessionId})`,
      })
      .from(wigglypopSessions)
      .where(
        and(
          eq(wigglypopSessions.uuid, uuid),
          gte(wigglypopSessions.createdAt, thirtyMinutesAgo),
        ),
      );
    return Number(rows[0]?.count ?? 0);
  }

  /**
   * Gets all distinct active session IDs for a UUID (created in the last 30 minutes).
   * Used in divergence logging to report which sessions are concurrent.
   */
  async getActiveSessions(uuid: string): Promise<string[]> {
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
    const rows = await this.db
      .selectDistinct({ sessionId: wigglypopSessions.sessionId })
      .from(wigglypopSessions)
      .where(
        and(
          eq(wigglypopSessions.uuid, uuid),
          gte(wigglypopSessions.createdAt, thirtyMinutesAgo),
        ),
      );
    return rows.map((r) => r.sessionId);
  }
}
