import { Injectable, Inject } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import {
  and,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
} from 'drizzle-orm';
import { GOB_RULES } from '../_shared/ranks';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  gobiernoZonas,
  gobiernoParcelas,
  gobiernoParcelaHistorial,
  gobiernoSubastas,
  gobiernoPujas,
  GobiernoZona,
  GobiernoParcela,
  GobiernoParcelaHistorial,
  GobiernoSubasta,
} from '@/_db/schema/SmartRotomGobierno';
import {
  CreateZonaDto,
  UpdateZonaDto,
  CreateParcelaHistorialDto,
} from './dto/urbanismo.dto';

@Injectable()
export class UrbanismoRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  // ==================== ZONAS ====================

  async listZonas(town?: string): Promise<GobiernoZona[]> {
    const where = town ? eq(gobiernoZonas.town, town) : undefined;
    return this.db
      .select()
      .from(gobiernoZonas)
      .where(where)
      .orderBy(desc(gobiernoZonas.createdAt));
  }

  async findZona(id: number): Promise<GobiernoZona | null> {
    const rows = await this.db
      .select()
      .from(gobiernoZonas)
      .where(eq(gobiernoZonas.id, id));
    return rows[0] ?? null;
  }

  async createZona(data: CreateZonaDto): Promise<GobiernoZona> {
    const result = await this.db.insert(gobiernoZonas).values({
      town: data.town,
      name: data.name,
      kind: data.kind,
      description: data.description,
    });
    return (await this.findZona(result[0].insertId)) as GobiernoZona;
  }

  async updateZona(
    id: number,
    data: UpdateZonaDto,
  ): Promise<GobiernoZona | null> {
    const set: Record<string, unknown> = {};
    if (data.town !== undefined) set.town = data.town;
    if (data.name !== undefined) set.name = data.name;
    if (data.kind !== undefined) set.kind = data.kind;
    if (data.description !== undefined) set.description = data.description;
    if (Object.keys(set).length > 0) {
      await this.db
        .update(gobiernoZonas)
        .set(set)
        .where(eq(gobiernoZonas.id, id));
    }
    return this.findZona(id);
  }

  async deleteZona(id: number): Promise<boolean> {
    const result = await this.db
      .delete(gobiernoZonas)
      .where(eq(gobiernoZonas.id, id));
    return result[0].affectedRows > 0;
  }

  // ============ PARCELAS (metadata only — ownership truth lives in the Teras database) ====

  async findParcelaByRegion(regionId: string): Promise<GobiernoParcela | null> {
    const rows = await this.db
      .select()
      .from(gobiernoParcelas)
      .where(eq(gobiernoParcelas.regionId, regionId));
    return rows[0] ?? null;
  }

  async findParcelasByRegions(regionIds: string[]): Promise<GobiernoParcela[]> {
    if (regionIds.length === 0) return [];
    return this.db
      .select()
      .from(gobiernoParcelas)
      .where(inArray(gobiernoParcelas.regionId, regionIds));
  }

  async upsertParcela(data: {
    regionId: string;
    town: string;
    number: number;
    zonaId?: number | null;
    status?: string;
    taxAmount?: number;
    taxDueAt?: string;
    notes?: string;
  }): Promise<GobiernoParcela> {
    const existing = await this.findParcelaByRegion(data.regionId);
    if (existing) {
      await this.db
        .update(gobiernoParcelas)
        .set({
          town: data.town,
          number: data.number,
          zonaId: data.zonaId,
          status: data.status,
          taxAmount: data.taxAmount,
          taxDueAt: data.taxDueAt ? new Date(data.taxDueAt) : undefined,
          notes: data.notes,
        })
        .where(eq(gobiernoParcelas.regionId, data.regionId));
      return (await this.findParcelaByRegion(data.regionId)) as GobiernoParcela;
    }

    await this.db.insert(gobiernoParcelas).values({
      regionId: data.regionId,
      town: data.town,
      number: data.number,
      zonaId: data.zonaId,
      status: data.status ?? 'ocupada',
      taxAmount: data.taxAmount ?? 500,
      taxDueAt: data.taxDueAt ? new Date(data.taxDueAt) : undefined,
      notes: data.notes,
    });
    return (await this.findParcelaByRegion(data.regionId)) as GobiernoParcela;
  }

  async updateParcela(
    regionId: string,
    data: Partial<{
      zonaId: number | null;
      status: string;
      taxAmount: number;
      taxDueAt: string;
      notes: string;
    }>,
  ): Promise<GobiernoParcela | null> {
    const set: Record<string, unknown> = { ...data };
    if ('taxDueAt' in data) {
      set.taxDueAt = data.taxDueAt ? new Date(data.taxDueAt) : null;
    }
    if (Object.keys(set).length > 0) {
      await this.db
        .update(gobiernoParcelas)
        .set(set)
        .where(eq(gobiernoParcelas.regionId, regionId));
    }
    return this.findParcelaByRegion(regionId);
  }

  async listAllParcelaMetadata(): Promise<GobiernoParcela[]> {
    return this.db.select().from(gobiernoParcelas);
  }

  // ==================== PARCELA HISTORIAL ====================

  async listHistorial(regionId: string) {
    return this.db
      .select()
      .from(gobiernoParcelaHistorial)
      .where(eq(gobiernoParcelaHistorial.regionId, regionId))
      .orderBy(desc(gobiernoParcelaHistorial.changedAt));
  }

  // The Historial screen: the aggregate ownership-change register across every plot in Teras,
  // not scoped to one region.
  async listAllHistorial(
    page: number,
    limit: number,
    filters: {
      town?: string;
      regionId?: string;
      dateFrom?: string;
      dateTo?: string;
    },
  ) {
    const conditions = [
      filters.town
        ? eq(gobiernoParcelaHistorial.town, filters.town)
        : undefined,
      filters.regionId
        ? eq(gobiernoParcelaHistorial.regionId, filters.regionId)
        : undefined,
      filters.dateFrom
        ? gte(gobiernoParcelaHistorial.changedAt, new Date(filters.dateFrom))
        : undefined,
      filters.dateTo
        ? lte(gobiernoParcelaHistorial.changedAt, new Date(filters.dateTo))
        : undefined,
    ].filter((c) => c !== undefined);
    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [items, totalRows] = await Promise.all([
      this.db
        .select()
        .from(gobiernoParcelaHistorial)
        .where(where)
        .orderBy(desc(gobiernoParcelaHistorial.changedAt))
        .limit(limit)
        .offset((page - 1) * limit),
      this.db
        .select({ total: sql<number>`count(*)` })
        .from(gobiernoParcelaHistorial)
        .where(where),
    ]);
    return { items, total: Number(totalRows[0]?.total ?? 0) };
  }

  async appendHistorial(regionId: string, data: CreateParcelaHistorialDto) {
    await this.db.insert(gobiernoParcelaHistorial).values({
      regionId,
      town: data.town,
      number: data.number,
      previousOwnerUuid: data.previousOwnerUuid,
      newOwnerUuid: data.newOwnerUuid,
      reason: data.reason,
    });
    return this.listHistorial(regionId);
  }

  /** The newest row of a plot's ownership history (ties on the second broken by id). */
  async latestHistorial(
    regionId: string,
  ): Promise<GobiernoParcelaHistorial | null> {
    const rows = await this.db
      .select()
      .from(gobiernoParcelaHistorial)
      .where(eq(gobiernoParcelaHistorial.regionId, regionId))
      .orderBy(
        desc(gobiernoParcelaHistorial.changedAt),
        desc(gobiernoParcelaHistorial.id),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  /** Every history row of a plot whose reason starts with `prefix` (an auction's own rows). */
  async historialByReasonPrefix(
    regionId: string,
    prefix: string,
  ): Promise<GobiernoParcelaHistorial[]> {
    const rows = await this.listHistorial(regionId);
    return rows.filter((r) => r.reason?.startsWith(prefix));
  }

  async insertHistorial(data: {
    regionId: string;
    town: string;
    number: number;
    previousOwnerUuid: string | null;
    newOwnerUuid: string | null;
    reason: string;
  }): Promise<number> {
    const result = await this.db.insert(gobiernoParcelaHistorial).values(data);
    return result[0].insertId;
  }

  // ==================== SUBASTAS ====================

  async listSubastas(
    page: number,
    limit: number,
    status?: string,
    town?: string,
  ) {
    const conditions = [
      status ? eq(gobiernoSubastas.status, status) : undefined,
      town ? eq(gobiernoSubastas.town, town) : undefined,
    ].filter((c) => c !== undefined);
    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [items, totalRows] = await Promise.all([
      this.db
        .select()
        .from(gobiernoSubastas)
        .where(where)
        .orderBy(desc(gobiernoSubastas.createdAt))
        .limit(limit)
        .offset((page - 1) * limit),
      this.db
        .select({ total: sql<number>`count(*)` })
        .from(gobiernoSubastas)
        .where(where),
    ]);
    return { items, total: Number(totalRows[0]?.total ?? 0) };
  }

  async findSubasta(id: number): Promise<GobiernoSubasta | null> {
    const rows = await this.db
      .select()
      .from(gobiernoSubastas)
      .where(eq(gobiernoSubastas.id, id));
    return rows[0] ?? null;
  }

  async createSubasta(data: {
    code: string;
    regionId: string;
    town: string;
    number: number;
    startBid: number;
    reason?: string;
    endsAt: string;
    createdByUuid: string;
  }): Promise<GobiernoSubasta> {
    const result = await this.db.insert(gobiernoSubastas).values({
      code: data.code,
      regionId: data.regionId,
      town: data.town,
      number: data.number,
      startBid: data.startBid,
      currentBid: data.startBid,
      reason: data.reason,
      status: 'live',
      endsAt: new Date(data.endsAt),
      createdByUuid: data.createdByUuid,
    });
    return (await this.findSubasta(result[0].insertId)) as GobiernoSubasta;
  }

  async updateSubasta(
    id: number,
    data: Partial<{
      startBid: number;
      reason: string;
      endsAt: string;
      status: string;
    }>,
  ): Promise<GobiernoSubasta | null> {
    const set: Record<string, unknown> = { ...data };
    if (data.endsAt) set.endsAt = new Date(data.endsAt);
    if (Object.keys(set).length > 0) {
      await this.db
        .update(gobiernoSubastas)
        .set(set)
        .where(eq(gobiernoSubastas.id, id));
    }
    return this.findSubasta(id);
  }

  async deleteSubasta(id: number): Promise<boolean> {
    const result = await this.db
      .delete(gobiernoSubastas)
      .where(eq(gobiernoSubastas.id, id));
    return result[0].affectedRows > 0;
  }

  /**
   * Records a bid, but only on an auction that is still live AND not past its end time, decided in
   * the same UPDATE that moves the leader. A due auction takes no more bids, which is what lets the
   * closer charge the leader it read. The amount is checked in that same UPDATE too (opening price
   * on a first bid, the leader's bid + the minimum raise after that), so two near-simultaneous bids
   * can never leave the lower one leading. Null when the auction no longer accepts that bid.
   */
  async placeBid(
    id: number,
    uuid: string,
    amount: number,
    now: Date,
  ): Promise<GobiernoSubasta | null> {
    const result = await this.db
      .update(gobiernoSubastas)
      .set({
        currentBid: amount,
        bidderUuid: uuid,
        bids: sql`${gobiernoSubastas.bids} + 1`,
      })
      .where(
        and(
          eq(gobiernoSubastas.id, id),
          eq(gobiernoSubastas.status, 'live'),
          gt(gobiernoSubastas.endsAt, now),
          or(
            and(
              isNull(gobiernoSubastas.bidderUuid),
              lte(gobiernoSubastas.startBid, amount),
            ),
            and(
              isNotNull(gobiernoSubastas.bidderUuid),
              lte(
                sql`${gobiernoSubastas.currentBid} + ${GOB_RULES.bidStep}`,
                amount,
              ),
            ),
          ),
        ),
      );
    if (result[0].affectedRows === 0) return null;
    await this.db.insert(gobiernoPujas).values({ subastaId: id, uuid, amount });
    return this.findSubasta(id);
  }

  /** The live auction of a plot, when there is one. */
  async findLiveSubastaByRegion(
    regionId: string,
  ): Promise<GobiernoSubasta | null> {
    const rows = await this.db
      .select()
      .from(gobiernoSubastas)
      .where(
        and(
          eq(gobiernoSubastas.regionId, regionId),
          eq(gobiernoSubastas.status, 'live'),
        ),
      );
    return rows[0] ?? null;
  }

  /**
   * Freezes a live auction's bidding by pulling its end time back to `now` (it is never moved
   * later). After this a bid is refused, so what the settlement reads next is final.
   */
  async fenceSubasta(id: number, now: Date): Promise<void> {
    await this.db
      .update(gobiernoSubastas)
      .set({ endsAt: sql`LEAST(${gobiernoSubastas.endsAt}, ${now})` })
      .where(
        and(eq(gobiernoSubastas.id, id), eq(gobiernoSubastas.status, 'live')),
      );
  }

  /**
   * Moves a live auction's end time, only while it has not ended (one conditional UPDATE): a
   * finished auction is always settled, never revived. False when it was not extendable.
   */
  async extendSubasta(id: number, endsAt: Date, now: Date): Promise<boolean> {
    const result = await this.db
      .update(gobiernoSubastas)
      .set({ endsAt })
      .where(
        and(
          eq(gobiernoSubastas.id, id),
          eq(gobiernoSubastas.status, 'live'),
          gt(gobiernoSubastas.endsAt, now),
        ),
      );
    return result[0].affectedRows > 0;
  }

  async listPujas(subastaId: number) {
    return this.db
      .select()
      .from(gobiernoPujas)
      .where(eq(gobiernoPujas.subastaId, subastaId))
      .orderBy(desc(gobiernoPujas.createdAt));
  }

  /**
   * Closes an auction only while it is still live AND still in the state the settlement read
   * (`expected`: the leader and the bid count it charged or judged). False when another caller
   * closed or cancelled it first, or a new bid arrived after an extension: the caller then undoes
   * what it did for that state.
   */
  async closeSubastaIfLive(
    id: number,
    settledTxId: number | null,
    expected: { bidderUuid: string | null; bids: number },
    now: Date,
  ): Promise<boolean> {
    const result = await this.db
      .update(gobiernoSubastas)
      .set({ status: 'closed', settledTxId })
      .where(
        and(
          eq(gobiernoSubastas.id, id),
          eq(gobiernoSubastas.status, 'live'),
          // Due: an extension that landed after the settle read it keeps the auction live. An
          // early close fences ends_at to `now` first, so it satisfies this too.
          lte(gobiernoSubastas.endsAt, now),
          expected.bidderUuid === null
            ? isNull(gobiernoSubastas.bidderUuid)
            : eq(gobiernoSubastas.bidderUuid, expected.bidderUuid),
          eq(gobiernoSubastas.bids, expected.bids),
        ),
      );
    return result[0].affectedRows > 0;
  }

  /**
   * Cancels an auction only while it is live AND its end time has not come, in one UPDATE. Once it
   * has ended it can only be settled (a crash after the charge is healed by re-running the settle).
   * False when it was not cancellable.
   */
  async cancelSubastaIfLive(id: number, now: Date): Promise<boolean> {
    const result = await this.db
      .update(gobiernoSubastas)
      .set({ status: 'cancelled' })
      .where(
        and(
          eq(gobiernoSubastas.id, id),
          eq(gobiernoSubastas.status, 'live'),
          gt(gobiernoSubastas.endsAt, now),
        ),
      );
    return result[0].affectedRows > 0;
  }
}
