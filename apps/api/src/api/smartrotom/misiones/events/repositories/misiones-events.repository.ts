import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, asc, desc, eq, gt, inArray, lte, lt, ne, SQL } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  misionesEventQuests,
  misionesEvents,
  MisionesEvent,
} from '@/_db/schema/SmartRotomMisiones';
import {
  IMisionesEventsRepository,
  MisionesEventRow,
  MisionesEventWrite,
  QuestEventClash,
} from './interfaces/misiones-events.repository.interface';

@Injectable()
export class MisionesEventsRepository implements IMisionesEventsRepository {
  constructor(
    @Inject(DRIZZLE) private db: MySql2Database<Record<string, never>>,
  ) {}

  async create(
    data: MisionesEventWrite,
    questIds: number[],
    createdByUuid: string,
  ): Promise<number> {
    return this.db.transaction(async (tx) => {
      const [res] = await tx
        .insert(misionesEvents)
        .values({ ...data, createdByUuid });
      const id = res.insertId;
      await tx
        .insert(misionesEventQuests)
        .values(questIds.map((questId) => ({ eventId: id, questId })));
      return id;
    });
  }

  async update(
    id: number,
    data: MisionesEventWrite,
    questIds: number[],
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: misionesEvents.id })
        .from(misionesEvents)
        .where(eq(misionesEvents.id, id));
      if (existing.length === 0) return false;
      await tx
        .update(misionesEvents)
        .set(data)
        .where(eq(misionesEvents.id, id));
      await tx
        .delete(misionesEventQuests)
        .where(eq(misionesEventQuests.eventId, id));
      await tx
        .insert(misionesEventQuests)
        .values(questIds.map((questId) => ({ eventId: id, questId })));
      return true;
    });
  }

  async close(id: number): Promise<boolean> {
    const existing = await this.findById(id);
    if (!existing) return false;
    await this.db
      .update(misionesEvents)
      .set({ closed: true })
      .where(eq(misionesEvents.id, id));
    return true;
  }

  async findById(id: number): Promise<MisionesEventRow | null> {
    const rows = await this.select(eq(misionesEvents.id, id));
    return rows[0] ?? null;
  }

  async findOpen(now: Date): Promise<MisionesEventRow[]> {
    return this.select(
      and(
        eq(misionesEvents.closed, false),
        lte(misionesEvents.opensAt, now),
        gt(misionesEvents.closesAt, now),
      ),
      'asc',
    );
  }

  async findAll(): Promise<MisionesEventRow[]> {
    return this.select(undefined);
  }

  async findOverlappingQuests(
    questIds: number[],
    opensAt: Date,
    closesAt: Date,
    excludeEventId?: number,
  ): Promise<QuestEventClash[]> {
    const conditions: (SQL | undefined)[] = [
      inArray(misionesEventQuests.questId, questIds),
      eq(misionesEvents.closed, false),
      // [a1, b1) and [a2, b2) overlap iff a1 < b2 and a2 < b1.
      lt(misionesEvents.opensAt, closesAt),
      gt(misionesEvents.closesAt, opensAt),
      excludeEventId === undefined
        ? undefined
        : ne(misionesEvents.id, excludeEventId),
    ];
    return this.db
      .select({
        questId: misionesEventQuests.questId,
        eventId: misionesEvents.id,
        title: misionesEvents.title,
      })
      .from(misionesEventQuests)
      .innerJoin(
        misionesEvents,
        eq(misionesEventQuests.eventId, misionesEvents.id),
      )
      .where(and(...conditions));
  }

  private async select(
    where: SQL | undefined,
    order: 'asc' | 'desc' = 'desc',
  ): Promise<MisionesEventRow[]> {
    const events = await this.db
      .select()
      .from(misionesEvents)
      .where(where)
      .orderBy(
        order === 'asc'
          ? asc(misionesEvents.opensAt)
          : desc(misionesEvents.opensAt),
        asc(misionesEvents.id),
      );
    if (events.length === 0) return [];
    const links = await this.db
      .select()
      .from(misionesEventQuests)
      .where(
        inArray(
          misionesEventQuests.eventId,
          events.map((e) => e.id),
        ),
      )
      .orderBy(asc(misionesEventQuests.questId));
    const byEvent = new Map<number, number[]>();
    for (const l of links) {
      const list = byEvent.get(l.eventId) ?? [];
      list.push(l.questId);
      byEvent.set(l.eventId, list);
    }
    return events.map((e: MisionesEvent) => ({
      id: e.id,
      title: e.title,
      description: e.description,
      opensAt: e.opensAt,
      closesAt: e.closesAt,
      closed: e.closed,
      questIds: byEvent.get(e.id) ?? [],
      createdAt: e.createdAt,
    }));
  }
}
