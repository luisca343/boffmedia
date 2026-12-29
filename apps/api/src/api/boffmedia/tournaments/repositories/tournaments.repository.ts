import { deflateSync } from 'node:zlib';
import { RequestRead } from '@api/_utils/request-read';
import { CutConfirmations } from './cut-confirmations.repository';
import { ReadBatch, RequestBatch } from '@api/_utils/read-batch';
import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import {
  and,
  desc,
  eq,
  inArray,
  isNull,
  like,
  lt,
  notInArray,
  sql,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  boffMediaTournaments,
  boffMediaTournamentParticipants,
  boffMediaTournamentRoster,
  boffMediaTournamentGroups,
  boffMediaTournamentMatches,
  boffMediaTournamentPhases,
  boffMediaTournamentPhaseEntrants,
  boffMediaTournamentMatchMessages,
  Tournament,
  TournamentParticipant,
  TournamentGroup,
  TournamentMatch,
  TournamentRosterMember,
  TournamentPhase,
  TournamentPhaseEntrant,
  TournamentMatchMessage,
} from '@/_db/schema/BoffMediaTournaments';
import {
  boffMediaGames,
  boffMediaEvents,
  boffMediaEventParticipants,
  boffMediaParticipants,
} from '@/_db/schema/BoffMediaEvents';
import { boffMediaUsers } from '@/_db/schema/BoffMedia';
import type {
  MatchSlot,
  MatchStatus,
  TournamentFormat,
  TournamentStatus,
} from '../tournaments.types';

type ProposalValues = {
  proposedByParticipantId: number;
  proposedTopScore: number;
  proposedBotScore: number;
  proposedGames: string;
  proposedAt: Date;
  proposalExpiresAt: Date;
};

export interface TournamentListRow extends Tournament {
  gameTitle: string | null;
  championName: string | null;
}

@Injectable()
export class TournamentsRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  /**
   * Run `fn` against a transaction-scoped repository. All writes commit together
   * or roll back — used for the advancement flow (dozens of inserts/updates).
   */
  async transaction<T>(
    fn: (repo: TournamentsRepository) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction((tx) =>
      fn(
        new TournamentsRepository(
          tx as unknown as MySql2Database<Record<string, never>>,
        ),
      ),
    );
  }

  // ── tournaments ────────────────────────────────────────────────────────────
  async create(
    values: typeof boffMediaTournaments.$inferInsert,
  ): Promise<number> {
    const [res] = await this.db.insert(boffMediaTournaments).values(values);
    return res.insertId;
  }

  async findById(id: number): Promise<Tournament | undefined> {
    const [row] = await this.db
      .select()
      .from(boffMediaTournaments)
      .where(
        and(
          eq(boffMediaTournaments.id, id),
          isNull(boffMediaTournaments.deletedAt),
        ),
      );
    return row;
  }

  async findBySlug(slug: string): Promise<TournamentListRow | undefined> {
    const champ = alias(boffMediaTournamentParticipants, 'champ');
    const [row] = await this.db
      .select({
        t: boffMediaTournaments,
        gameTitle: boffMediaGames.title,
        championName: champ.name,
      })
      .from(boffMediaTournaments)
      .leftJoin(
        boffMediaGames,
        eq(boffMediaTournaments.gameId, boffMediaGames.id),
      )
      .leftJoin(champ, eq(boffMediaTournaments.championParticipantId, champ.id))
      .where(
        and(
          eq(boffMediaTournaments.slug, slug),
          isNull(boffMediaTournaments.deletedAt),
        ),
      );
    if (!row) return undefined;
    return {
      ...row.t,
      gameTitle: row.gameTitle,
      championName: row.championName,
    };
  }

  async findByIdRow(id: number): Promise<TournamentListRow | undefined> {
    const champ = alias(boffMediaTournamentParticipants, 'champ');
    const [row] = await this.db
      .select({
        t: boffMediaTournaments,
        gameTitle: boffMediaGames.title,
        championName: champ.name,
      })
      .from(boffMediaTournaments)
      .leftJoin(
        boffMediaGames,
        eq(boffMediaTournaments.gameId, boffMediaGames.id),
      )
      .leftJoin(champ, eq(boffMediaTournaments.championParticipantId, champ.id))
      .where(
        and(
          eq(boffMediaTournaments.id, id),
          isNull(boffMediaTournaments.deletedAt),
        ),
      );
    if (!row) return undefined;
    return {
      ...row.t,
      gameTitle: row.gameTitle,
      championName: row.championName,
    };
  }

  async slugExists(slug: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: boffMediaTournaments.id })
      .from(boffMediaTournaments)
      .where(eq(boffMediaTournaments.slug, slug));
    return !!row;
  }

  private visibleTo(viewerId?: number) {
    const ev = boffMediaEvents,
      ep = boffMediaEventParticipants,
      person = boffMediaParticipants;
    const member =
      viewerId == null
        ? sql`false`
        : sql`exists(select 1 from ${ep}
        join ${person} on ${person.id}=${ep.participantId}
        where ${ep.eventId}=${ev.id} and ${person.userId}=${viewerId} and ${ep.status} in ('registered','confirmed'))`;
    return sql`(${boffMediaTournaments.eventId} is null or exists(select 1 from ${ev}
        where ${ev.id}=${boffMediaTournaments.eventId} and ${ev.deletedAt} is null and (${ev.visibility}<>'private' or ${member})))`;
  }

  async list(filters: {
    status?: TournamentStatus;
    format?: TournamentFormat;
    gameId?: number;
    eventId?: number;
    q?: string;
    viewerId?: number;
    admin?: boolean;
    limit: number;
    offset: number;
  }): Promise<TournamentListRow[]> {
    const champ = alias(boffMediaTournamentParticipants, 'champ');
    const where = [isNull(boffMediaTournaments.deletedAt)];
    if (!filters.admin) {
      where.push(this.visibleTo(filters.viewerId));
    }
    if (filters.status)
      where.push(eq(boffMediaTournaments.status, filters.status));
    if (filters.format)
      where.push(eq(boffMediaTournaments.format, filters.format));
    if (filters.gameId != null)
      where.push(eq(boffMediaTournaments.gameId, filters.gameId));
    if (filters.eventId != null)
      where.push(eq(boffMediaTournaments.eventId, filters.eventId));
    if (filters.q)
      where.push(like(boffMediaTournaments.name, `%${filters.q}%`));

    const rows = await this.db
      .select({
        t: boffMediaTournaments,
        gameTitle: boffMediaGames.title,
        championName: champ.name,
      })
      .from(boffMediaTournaments)
      .leftJoin(
        boffMediaGames,
        eq(boffMediaTournaments.gameId, boffMediaGames.id),
      )
      .leftJoin(champ, eq(boffMediaTournaments.championParticipantId, champ.id))
      .where(and(...where))
      .orderBy(
        desc(boffMediaTournaments.createdAt),
        desc(boffMediaTournaments.id),
      )
      .limit(filters.limit)
      .offset(filters.offset);

    return rows.map((r) => ({
      ...r.t,
      gameTitle: r.gameTitle,
      championName: r.championName,
    }));
  }

  async phaseNames(ids: number[]): Promise<Map<number, string[]>> {
    const names = new Map<number, string[]>();
    if (!ids.length) return names;
    const table = boffMediaTournamentPhases;
    const rows = await this.db
      .select({ id: table.tournamentId, name: table.name })
      .from(table)
      .where(inArray(table.tournamentId, ids))
      .orderBy(table.phaseOrder);
    for (const row of rows) {
      const list = names.get(row.id) ?? [];
      list.push(row.name);
      names.set(row.id, list);
    }
    return names;
  }

  async participantCounts(
    tournamentIds: number[],
  ): Promise<Map<number, number>> {
    if (tournamentIds.length === 0) return new Map();
    const rows = await this.db
      .select({
        tournamentId: boffMediaTournamentParticipants.tournamentId,
        count: sql<number>`COUNT(*)`,
      })
      .from(boffMediaTournamentParticipants)
      .where(
        inArray(boffMediaTournamentParticipants.tournamentId, tournamentIds),
      )
      .groupBy(boffMediaTournamentParticipants.tournamentId);
    return new Map(rows.map((r) => [r.tournamentId, Number(r.count)]));
  }

  async update(
    id: number,
    patch: Partial<typeof boffMediaTournaments.$inferInsert>,
  ): Promise<void> {
    await this.db
      .update(boffMediaTournaments)
      .set(patch)
      .where(eq(boffMediaTournaments.id, id));
  }

  /**
   * Take a write lock on the tournament row for the rest of the transaction.
   *
   * Bracket generation and phase advancement are multi-statement reads-then-writes
   * over the same rows: without this, two concurrent generates (an admin
   * double-click is enough) interleave their entrant freeze and match inserts,
   * and the orphan back-tag can claim the other's matches. Serialising on the
   * parent row is cheaper than locking every match, and every writer of a
   * tournament's structure passes through here.
   *
   * Must be called inside a transaction — outside one the lock is released
   * immediately and buys nothing.
   */
  private fastEntry = false;
  async lockTournament(id: number): Promise<Tournament | undefined> {
    const [row] = await this.db
      .select({
        tournament: boffMediaTournaments,
        version: sql<string>`version()`,
      })
      .from(boffMediaTournaments)
      .where(eq(boffMediaTournaments.id, id))
      .for('update');
    // Transaction-local capability. Keep the portable path for MySQL.
    this.fastEntry =
      !!row &&
      /^(?:1[1-9]|10\.(?:[6-9]|1\d)\.)/.test(row.version) &&
      /mariadb/i.test(row.version);
    return row?.tournament;
  }

  /**
   * Does this user hold an active membership (registered|confirmed) in the
   * event the tournament hangs off?
   *
   * Schema-level import of the events tables rather than a dependency on the
   * events module: the events module already reaches into the randomizer schema
   * the same way, and a Nest-level dependency here would be a new cycle.
   */
  /** The event a tournament hangs off, for the detail's cross-link + gating. */
  async canViewEvent(eventId: number | null, userId?: number, admin = false) {
    if (eventId == null || admin) return true;
    const event = await this.findEventContext(eventId);
    if (!event) return false;
    return (
      event.visibility !== 'private' ||
      (userId != null && (await this.hasActiveEventMembership(eventId, userId)))
    );
  }

  async findEventContext(
    eventId: number,
  ): Promise<
    | { id: number; title: string; visibility: string; status: string }
    | undefined
  > {
    const [row] = await this.db
      .select({
        id: boffMediaEvents.id,
        title: boffMediaEvents.title,
        visibility: boffMediaEvents.visibility,
        status: boffMediaEvents.status,
      })
      .from(boffMediaEvents)
      .where(
        and(eq(boffMediaEvents.id, eventId), isNull(boffMediaEvents.deletedAt)),
      );
    return row;
  }

  async hasActiveEventMembership(
    eventId: number,
    userId: number,
  ): Promise<boolean> {
    const [row] = await this.db
      .select({ one: sql`1` })
      .from(boffMediaEventParticipants)
      .innerJoin(
        boffMediaParticipants,
        eq(boffMediaParticipants.id, boffMediaEventParticipants.participantId),
      )
      .where(
        and(
          eq(boffMediaEventParticipants.eventId, eventId),
          eq(boffMediaParticipants.userId, userId),
          inArray(boffMediaEventParticipants.status, [
            'registered',
            'confirmed',
          ]),
        ),
      )
      .limit(1);
    return row != null;
  }

  async softDelete(id: number): Promise<void> {
    // When soft-deleting, rename the slug to free it for reuse. A deleted
    // tournament is invisible to all queries (filtered by isNull(deletedAt)),
    // but the slug column is globally unique. By appending a deleted marker,
    // we keep the row findable by id and audit logs while unblocking the slug.
    await this.db
      .update(boffMediaTournaments)
      .set({
        deletedAt: new Date(),
        slug: sql`CONCAT(${boffMediaTournaments.slug}, '__deleted_', ${id})`,
      })
      .where(eq(boffMediaTournaments.id, id));
  }

  // ── participants ────────────────────────────────────────────────────────────
  async usersForRegistration(ids: number[], tournamentId: number) {
    const p = boffMediaTournamentParticipants;
    return this.db
      .select({
        id: boffMediaUsers.id,
        username: boffMediaUsers.username,
        profilePicture: boffMediaUsers.profilePicture,
        registeredId: p.id,
        occupied:
          sql<number>`(select count(*) from ${p} as seats where seats.tournament_id=${tournamentId})`.mapWith(
            Number,
          ),
      })
      .from(boffMediaUsers)
      .leftJoin(
        p,
        and(eq(p.tournamentId, tournamentId), eq(p.userId, boffMediaUsers.id)),
      )
      .where(
        and(inArray(boffMediaUsers.id, ids), isNull(boffMediaUsers.deletedAt)),
      );
  }

  async registeredEventUsers(eventId: number, ids: number[]) {
    const members = await this.db
      .select({ userId: boffMediaParticipants.userId })
      .from(boffMediaEventParticipants)
      .innerJoin(
        boffMediaParticipants,
        eq(boffMediaParticipants.id, boffMediaEventParticipants.participantId),
      )
      .where(
        and(
          eq(boffMediaEventParticipants.eventId, eventId),
          inArray(boffMediaParticipants.userId, ids),
          inArray(boffMediaEventParticipants.status, [
            'registered',
            'confirmed',
          ]),
        ),
      );
    return new Set(members.map((p) => p.userId));
  }

  // Only for distinct default solo entries after lockTournament. The window
  // count gates the ENTIRE insert. Any conflict or capacity issue writes zero
  // rows and goes through the normal per-player decisions under the same lock.
  async trySoloBatch(tournamentId: number, ids: number[], cap: number | null) {
    if (!this.fastEntry) return [];
    const p = boffMediaTournamentParticipants;
    const [result] = await this.db.execute(sql`
      insert into ${p} (tournament_id,kind,user_id,name,avatar)
      select ${tournamentId},'solo',eligible.uid,
        coalesce(nullif(eligible.username,''),'Jugador'),eligible.profile_picture
      from (
        select j.seq, j.uid, u.username, u.profile_picture, count(*) over () as eligible_count
        from json_table(${JSON.stringify(ids)}, '$[*]' columns(seq for ordinality,uid int path '$')) j
        join ${boffMediaUsers} u on u.id=j.uid and u.deleted_at is null
        left join ${p} existing on existing.tournament_id=${tournamentId} and existing.user_id=j.uid
        where existing.id is null
      ) eligible
      where eligible.eligible_count=${ids.length}
      and (${cap} is null or (select count(*) from ${p} where tournament_id=${tournamentId})+${ids.length}<=${cap})
      order by eligible.seq
      returning id,tournament_id as tournamentId,kind,user_id as userId,name,tag,avatar,country,
        seed,status,hue,group_id as groupId,score,meta,verified,teamsheet,checked_in_at as checkedInAt,
        created_at as createdAt,updated_at as updatedAt`);
    const rows = result as unknown as TournamentParticipant[];
    if (rows.length && rows.length !== ids.length)
      throw new Error('Incomplete registration batch');
    return rows.map((row) => ({ ...row, verified: !!row.verified }));
  }

  async insertParticipants(
    rows: (typeof boffMediaTournamentParticipants.$inferInsert)[],
  ) {
    if (!rows.length) return [];
    await this.db.insert(boffMediaTournamentParticipants).values(rows);
    return this.participantsForUsers(
      rows[0].tournamentId,
      rows.map((r) => r.userId!),
    );
  }

  async checkInSeats(tournamentId: number, ids: number[]) {
    const p = boffMediaTournamentParticipants;
    // Same acceptance as parseTeamsheet: only non-empty JSON arrays.
    return this.db
      .select({
        id: p.id,
        userId: p.userId,
        status: p.status,
        hasSheet: sql<number>`case when json_valid(${p.teamsheet}) then
        json_type(${p.teamsheet})='ARRAY' and json_length(${p.teamsheet})>0 else 0 end`.mapWith(
          Number,
        ),
      })
      .from(p)
      .where(and(eq(p.tournamentId, tournamentId), inArray(p.userId, ids)));
  }

  async sheetSeats(tournamentId: number, ids: number[]) {
    const p = boffMediaTournamentParticipants;
    return this.db
      .select({
        id: p.id,
        userId: p.userId,
        status: p.status,
        checkedInAt: p.checkedInAt,
      })
      .from(p)
      .where(and(eq(p.tournamentId, tournamentId), inArray(p.userId, ids)));
  }

  async participantsForUsers(tournamentId: number, ids: number[]) {
    const p = boffMediaTournamentParticipants;
    return this.db
      .select()
      .from(p)
      .where(and(eq(p.tournamentId, tournamentId), inArray(p.userId, ids)));
  }

  async updateEntryFields(
    tournamentId: number,
    column: 'checkedInAt' | 'teamsheet',
    values: Map<number, string | Date | null>,
  ) {
    if (!values.size) return;
    const p = boffMediaTournamentParticipants;
    if (this.fastEntry && column === 'teamsheet' && values.size >= 32) {
      // MySQL COMPRESS framing. Parameterize the base64 to avoid connection
      // character set conversions. Never accept compressed bytes from clients.
      const bytes = Buffer.from(JSON.stringify([...values]));
      const header = Buffer.alloc(4);
      header.writeUInt32LE(bytes.length);
      const packed = Buffer.concat([
        header,
        deflateSync(bytes, { level: 1 }),
      ]).toString('base64');
      const [result] = await this.db.execute(sql`
        update ${p} as target join json_table(
          convert(uncompress(from_base64(${packed})) using utf8mb4),
          '$[*]' columns(pid int path '$[0]' error on error, sheet text path '$[1]' error on error)
        ) as incoming on target.id=incoming.pid
        set target.teamsheet=incoming.sheet where target.tournament_id=${tournamentId}`);
      // mysql2 requests FOUND_ROWS, so idempotent submissions also count.
      if (
        (result as unknown as { affectedRows: number }).affectedRows !==
        values.size
      )
        throw new Error('Incomplete teamsheet write');
      return;
    }
    const first = values.values().next().value;
    if (
      column === 'checkedInAt' &&
      first instanceof Date &&
      [...values.values()].every((value) => value === first)
    ) {
      await this.db
        .update(p)
        .set({ checkedInAt: first })
        .where(
          and(
            eq(p.tournamentId, tournamentId),
            inArray(p.id, [...values.keys()]),
          ),
        );
      return;
    }
    const cases = Array.from(
      values,
      ([id, value]) => sql`when ${id} then ${sql.param(value, p[column])}`,
    );
    await this.db
      .update(p)
      .set({ [column]: sql`case ${p.id} ${sql.join(cases, sql` `)} end` })
      .where(
        and(
          eq(p.tournamentId, tournamentId),
          inArray(p.id, [...values.keys()]),
        ),
      );
  }

  async addParticipant(
    values: typeof boffMediaTournamentParticipants.$inferInsert,
  ): Promise<number> {
    const [res] = await this.db
      .insert(boffMediaTournamentParticipants)
      .values(values);
    return res.insertId;
  }

  async listParticipants(
    tournamentId: number,
  ): Promise<TournamentParticipant[]> {
    return this.db
      .select()
      .from(boffMediaTournamentParticipants)
      .where(eq(boffMediaTournamentParticipants.tournamentId, tournamentId))
      .orderBy(
        boffMediaTournamentParticipants.seed,
        boffMediaTournamentParticipants.id,
      );
  }

  async findParticipant(
    id: number,
  ): Promise<TournamentParticipant | undefined> {
    const [row] = await this.db
      .select()
      .from(boffMediaTournamentParticipants)
      .where(eq(boffMediaTournamentParticipants.id, id));
    return row;
  }

  async findParticipantByUser(
    tournamentId: number,
    userId: number,
  ): Promise<TournamentParticipant | undefined> {
    const [row] = await this.db
      .select()
      .from(boffMediaTournamentParticipants)
      .where(
        and(
          eq(boffMediaTournamentParticipants.tournamentId, tournamentId),
          eq(boffMediaTournamentParticipants.userId, userId),
        ),
      );
    return row;
  }

  async updateParticipant(
    id: number,
    patch: Partial<typeof boffMediaTournamentParticipants.$inferInsert>,
  ): Promise<void> {
    await this.db
      .update(boffMediaTournamentParticipants)
      .set(patch)
      .where(eq(boffMediaTournamentParticipants.id, id));
  }

  /**
   * Hard-delete a participant only if they have no matches referencing them.
   * Use a row lock to make the check and delete atomic. The check prevents a
   * participant who was seeded into a bracket from being deleted, which would
   * leave matches with empty slots that standings and advancement silently skip.
   *
   * Returns false if the delete was refused (participant in matches);
   * true if the delete succeeded.
   */
  async removeParticipant(
    id: number,
  ): Promise<{ success: boolean; reason?: string }> {
    return this.db.transaction(async (tx) => {
      const [p] = await tx
        .select()
        .from(boffMediaTournamentParticipants)
        .where(eq(boffMediaTournamentParticipants.id, id))
        .for('update');

      if (!p) {
        return { success: false, reason: 'not_found' };
      }

      // Check if this participant is referenced by any match as a player or result.
      // This must be under the lock to prevent a concurrent bracket generation
      // from seeding this participant between the check and the delete.
      const matches = await tx
        .select({ id: boffMediaTournamentMatches.id })
        .from(boffMediaTournamentMatches)
        .where(
          and(
            eq(boffMediaTournamentMatches.tournamentId, p.tournamentId),
            sql`(
              ${boffMediaTournamentMatches.topParticipantId} = ${id}
              OR ${boffMediaTournamentMatches.botParticipantId} = ${id}
              OR ${boffMediaTournamentMatches.winnerParticipantId} = ${id}
              OR ${boffMediaTournamentMatches.proposedByParticipantId} = ${id}
            )`,
          ),
        )
        .limit(1);

      if (matches.length > 0) {
        return {
          success: false,
          reason: 'in_bracket',
        };
      }

      await tx
        .delete(boffMediaTournamentParticipants)
        .where(eq(boffMediaTournamentParticipants.id, id));

      return { success: true };
    });
  }

  // ── roster ──────────────────────────────────────────────────────────────────
  async addRosterMembers(
    rows: (typeof boffMediaTournamentRoster.$inferInsert)[],
  ): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(boffMediaTournamentRoster).values(rows);
  }

  async listRoster(
    participantIds: number[],
  ): Promise<TournamentRosterMember[]> {
    if (participantIds.length === 0) return [];
    return this.db
      .select()
      .from(boffMediaTournamentRoster)
      .where(inArray(boffMediaTournamentRoster.participantId, participantIds));
  }

  async clearRoster(participantId: number): Promise<void> {
    await this.db
      .delete(boffMediaTournamentRoster)
      .where(eq(boffMediaTournamentRoster.participantId, participantId));
  }

  // ── groups ──────────────────────────────────────────────────────────────────
  async createGroup(
    values: typeof boffMediaTournamentGroups.$inferInsert,
  ): Promise<number> {
    const [res] = await this.db
      .insert(boffMediaTournamentGroups)
      .values(values);
    return res.insertId;
  }

  async listGroups(tournamentId: number): Promise<TournamentGroup[]> {
    return this.db
      .select()
      .from(boffMediaTournamentGroups)
      .where(eq(boffMediaTournamentGroups.tournamentId, tournamentId))
      .orderBy(boffMediaTournamentGroups.order);
  }

  async deleteGroups(tournamentId: number): Promise<void> {
    await this.db
      .delete(boffMediaTournamentGroups)
      .where(eq(boffMediaTournamentGroups.tournamentId, tournamentId));
  }

  async deleteGroupsByPhase(phaseId: number): Promise<void> {
    await this.db
      .delete(boffMediaTournamentGroups)
      .where(eq(boffMediaTournamentGroups.phaseId, phaseId));
  }

  // ── matches ──────────────────────────────────────────────────────────────────
  async setSeeds(rows: { id: number; seed: number }[]): Promise<void> {
    if (!rows.length) return;
    const p = boffMediaTournamentParticipants;
    const cases = rows.map((r) => sql`when ${r.id} then ${r.seed}`);
    await this.db
      .update(p)
      .set({
        seed: sql`case ${p.id} ${sql.join(cases, sql` `)} else ${p.seed} end`,
      })
      .where(
        inArray(
          p.id,
          rows.map((r) => r.id),
        ),
      );
  }

  async eliminateParticipants(
    tournamentId: number,
    ids: number[],
  ): Promise<void> {
    if (!ids.length) return;
    const p = boffMediaTournamentParticipants;
    await this.db
      .update(p)
      .set({ status: 'eliminated' })
      .where(
        and(
          eq(p.tournamentId, tournamentId),
          inArray(p.id, ids),
          eq(p.status, 'active'),
        ),
      );
  }

  async insertMatches(
    rows: (typeof boffMediaTournamentMatches.$inferInsert)[],
  ): Promise<void> {
    if (rows.length)
      await this.db.insert(boffMediaTournamentMatches).values(rows);
  }

  async insertMatch(
    values: typeof boffMediaTournamentMatches.$inferInsert,
  ): Promise<number> {
    const [res] = await this.db
      .insert(boffMediaTournamentMatches)
      .values(values);
    return res.insertId;
  }

  // Read only approved display fields. No teams, user ids or pending scores.
  async broadcastMatch(tournamentId: number, id: number) {
    const m = boffMediaTournamentMatches;
    const top = alias(boffMediaTournamentParticipants, 'broadcastTop');
    const bot = alias(boffMediaTournamentParticipants, 'broadcastBot');
    const [row] = await this.db
      .select({
        id: m.id,
        phaseId: m.phaseId,
        round: m.roundNumber,
        position: m.position,
        bracket: m.bracket,
        status: m.status,
        top: top.name,
        bot: bot.name,
        topScore: m.topScore,
        botScore: m.botScore,
        winner: sql<
          'top' | 'bot' | null
        >`case when ${m.status}='completed' then case when ${m.winnerParticipantId}=${top.id} then 'top' when ${m.winnerParticipantId}=${bot.id} then 'bot' end end`,
        version: m.version,
      })
      .from(m)
      .innerJoin(
        top,
        and(eq(top.tournamentId, tournamentId), eq(top.id, m.topParticipantId)),
      )
      .innerJoin(
        bot,
        and(eq(bot.tournamentId, tournamentId), eq(bot.id, m.botParticipantId)),
      )
      .where(
        and(
          eq(m.tournamentId, tournamentId),
          eq(m.id, id),
          inArray(m.status, ['live', 'ready', 'completed']),
        ),
      );
    return row;
  }

  async circuitEvents() {
    const t = boffMediaTournaments;
    return this.db
      .select({
        id: t.id,
        name: t.name,
        slug: t.slug,
        gameId: t.gameId,
        game: boffMediaGames.title,
        circuit: t.vgcCircuit,
        season: t.vgcSeason,
        division: t.vgcDivision,
        tier: t.vgcTier,
        champion: t.championParticipantId,
        start: t.startDate,
      })
      .from(t)
      .innerJoin(boffMediaGames, eq(boffMediaGames.id, t.gameId))
      .where(
        and(
          this.visibleTo(),
          isNull(t.deletedAt),
          eq(t.status, 'completed'),
          sql`${t.vgcCircuit} is not null and ${t.vgcSeason} is not null and ${t.vgcDivision} is not null and ${t.vgcTier} is not null and ${t.championParticipantId} is not null`,
        ),
      )
      .orderBy(desc(t.vgcSeason), desc(t.id));
  }

  async circuitResults(ids: number[]) {
    const p = boffMediaTournamentParticipants,
      e = boffMediaTournamentPhaseEntrants,
      ph = boffMediaTournamentPhases,
      m = boffMediaTournamentMatches;
    const [seats, matches] = await Promise.all([
      this.db
        .select({
          tournamentId: p.tournamentId,
          id: p.id,
          userId: p.userId,
          name: p.name,
          status: p.status,
          checkedInAt: p.checkedInAt,
          stage: ph.phaseOrder,
          format: ph.format,
          seed: e.seed,
        })
        .from(p)
        .innerJoin(e, eq(p.id, e.participantId))
        .innerJoin(
          ph,
          and(eq(e.phaseId, ph.id), eq(ph.tournamentId, p.tournamentId)),
        )
        .where(inArray(p.tournamentId, ids))
        .orderBy(ph.phaseOrder, e.seed),
      this.db
        .select({
          tournamentId: m.tournamentId,
          topParticipantId: m.topParticipantId,
          botParticipantId: m.botParticipantId,
          topScore: m.topScore,
          botScore: m.botScore,
          winnerParticipantId: m.winnerParticipantId,
          roundNumber: m.roundNumber,
          status: m.status,
          bracket: m.bracket,
        })
        .from(m)
        .where(
          and(
            inArray(m.tournamentId, ids),
            inArray(m.status, ['bye', 'completed']),
          ),
        ),
    ]);
    return { seats, matches };
  }

  async personalRecord(userId: number) {
    const t = boffMediaTournaments,
      p = boffMediaTournamentParticipants,
      m = boffMediaTournamentMatches;
    return this.db
      .select({
        tournamentId: t.id,
        slug: t.slug,
        name: t.name,
        eventId: t.eventId,
        gameId: t.gameId,
        played: sql<number>`count(*)`.mapWith(Number),
        wins: sql<number>`sum(case when ${m.winnerParticipantId}=${p.id} then 1 else 0 end)`.mapWith(
          Number,
        ),
        draws:
          sql<number>`sum(case when ${m.winnerParticipantId} is null then 1 else 0 end)`.mapWith(
            Number,
          ),
        champion:
          sql<number>`max(case when ${t.championParticipantId}=${p.id} then 1 else 0 end)`.mapWith(
            Number,
          ),
      })
      .from(p)
      .innerJoin(t, eq(t.id, p.tournamentId))
      .innerJoin(
        m,
        and(
          eq(m.tournamentId, t.id),
          sql`(${m.topParticipantId}=${p.id} or ${m.botParticipantId}=${p.id})`,
        ),
      )
      .where(
        and(
          eq(p.userId, userId),
          this.visibleTo(userId),
          isNull(t.deletedAt),
          eq(t.status, 'completed'),
          eq(m.status, 'completed'),
          sql`${m.topParticipantId} is not null and ${m.botParticipantId} is not null`,
        ),
      )
      .groupBy(t.id, t.slug, t.name, t.eventId, t.gameId)
      .orderBy(desc(t.id));
  }

  async requestJudgeOnce(match: TournamentMatch) {
    const m = boffMediaTournamentMatches;
    const [result] = await this.db
      .update(m)
      .set({ judgeRequestedAt: new Date() })
      .where(
        and(
          eq(m.id, match.id),
          eq(m.tournamentId, match.tournamentId),
          eq(m.version, match.version),
          eq(m.topParticipantId, match.topParticipantId!),
          eq(m.botParticipantId, match.botParticipantId!),
          inArray(m.status, ['live', 'ready']),
          isNull(m.judgeRequestedAt),
          sql`${m.proposalState} <=> ${match.proposalState}`,
          sql`${m.proposedByParticipantId} <=> ${match.proposedByParticipantId}`,
        ),
      );
    return result.affectedRows === 1;
  }

  async listMatches(tournamentId: number): Promise<TournamentMatch[]> {
    return this.db
      .select()
      .from(boffMediaTournamentMatches)
      .where(eq(boffMediaTournamentMatches.tournamentId, tournamentId))
      .orderBy(
        boffMediaTournamentMatches.bracket,
        boffMediaTournamentMatches.roundNumber,
        boffMediaTournamentMatches.position,
      );
  }

  // Read seats, rules and proposal from a single snapshot. Never cache across requests.
  private readonly reports = new ReadBatch<
    number,
    | {
        t: Pick<
          Tournament,
          | 'id'
          | 'status'
          | 'bestOf'
          | 'name'
          | 'slug'
          | 'autoVerifyMinutes'
          | 'vgcRegulation'
        >;
        match: TournamentMatch;
        smallCut: number;
        maxWinnersRound: number;
        phase: Pick<
          TournamentPhase,
          'status' | 'bestOf' | 'finalsBestOf' | 'format'
        > | null;
        top: Pick<
          TournamentParticipant,
          'id' | 'userId' | 'name' | 'status'
        > | null;
        bot: Pick<
          TournamentParticipant,
          'id' | 'userId' | 'name' | 'status'
        > | null;
      }
    | undefined
  >(async (ids) => {
    const m = boffMediaTournamentMatches,
      t = boffMediaTournaments,
      p = boffMediaTournamentPhases;
    const top = alias(boffMediaTournamentParticipants, 'topSeat'),
      bot = alias(boffMediaTournamentParticipants, 'botSeat');
    const rows = await this.db
      .select({
        // Do not fetch both teamsheets and the entire event for every result.
        t: {
          id: t.id,
          status: t.status,
          bestOf: t.bestOf,
          name: t.name,
          slug: t.slug,
          autoVerifyMinutes: t.autoVerifyMinutes,
          vgcRegulation: t.vgcRegulation,
        },
        match: m,
        // A small single-elimination bracket fits in one lock set. Count
        // only for these phases and never on the Swiss hot path.
        maxWinnersRound: sql<number>`case when ${p.finalsBestOf} is not null and ${p.format}='single' then
          (select coalesce(max(w.round_number),0) from ${m} as w where w.phase_id=${p.id} and w.bracket='winners')
          else 0 end`,
        smallCut: sql<number>`case when ${p.format}='single' then
          (select count(*) from ${m} as cut_size where cut_size.phase_id=${p.id}) <= 32
          else 0 end`,
        phase: {
          status: p.status,
          bestOf: p.bestOf,
          finalsBestOf: p.finalsBestOf,
          format: p.format,
        },
        top: {
          id: top.id,
          userId: top.userId,
          name: top.name,
          status: top.status,
        },
        bot: {
          id: bot.id,
          userId: bot.userId,
          name: bot.name,
          status: bot.status,
        },
      })
      .from(m)
      .innerJoin(t, and(eq(t.id, m.tournamentId), isNull(t.deletedAt)))
      .leftJoin(p, eq(p.id, m.phaseId))
      .leftJoin(
        top,
        and(eq(top.id, m.topParticipantId), eq(top.tournamentId, t.id)),
      )
      .leftJoin(
        bot,
        and(eq(bot.id, m.botParticipantId), eq(bot.tournamentId, t.id)),
      )
      .where(inArray(m.id, ids));
    const byId = new Map(rows.map((r) => [r.match.id, r]));
    return ids.map((id) => byId.get(id));
  }, 128);
  readonly pendingReport = new RequestRead<
    Awaited<ReturnType<TournamentsRepository['reportContext']>>
  >();
  reportContext(id: number) {
    return this.reports.get(id);
  }

  async findMatch(id: number): Promise<TournamentMatch | undefined> {
    const [row] = await this.db
      .select()
      .from(boffMediaTournamentMatches)
      .where(eq(boffMediaTournamentMatches.id, id));
    return row;
  }

  async updateMatch(
    id: number,
    patch: Partial<typeof boffMediaTournamentMatches.$inferInsert>,
  ): Promise<void> {
    await this.db
      .update(boffMediaTournamentMatches)
      .set(patch)
      .where(eq(boffMediaTournamentMatches.id, id));
  }

  /**
   * Atomically write a settlement onto a match. A normal settle refuses a match
   * that is already resolved, so the three writers that can land on one match
   * (rival confirm, proposal expiry, admin report) cannot each propagate the
   * same result — the loser gets `false` instead of silently re-advancing a
   * winner into the next round. An amend deliberately targets a resolved match,
   * so it skips the status guard; `matches.report` gates that on `assertAmendable`.
   *
   * Every settlement patch carries a fresh `reportedAt`, so the row always
   * changes when it matches and mysql2's `affectedRows` is a faithful "I won".
   *
   * For amends (allowResolved=true), optional `expectedVersion` enables
   * optimistic concurrency: the update succeeds only if the match has not been
   * amended again since the admin last loaded it. Omit for non-amend paths.
   */
  async claimSettlement(
    matchId: number,
    patch: Partial<typeof boffMediaTournamentMatches.$inferInsert>,
    opts: {
      allowResolved: boolean;
      expectedVersion?: number;
    },
  ): Promise<boolean> {
    const conditions = [eq(boffMediaTournamentMatches.id, matchId)];

    // For non-amend paths: enforce that the match is not yet settled.
    if (!opts.allowResolved) {
      conditions.push(
        notInArray(boffMediaTournamentMatches.status, ['completed', 'bye']),
      );
    }

    // For amend paths with optimistic concurrency: enforce version match.
    //
    // Fail closed. `allowResolved` drops the status guard, so the version IS the
    // guard on this path; treating a missing version as "no condition" would
    // leave the bare `WHERE id = ?` that lets two concurrent amends overwrite
    // one another. A caller that reaches here without one is a programming
    // error, not a request to skip the check.
    if (opts.allowResolved) {
      if (opts.expectedVersion === undefined) {
        throw new Error(
          'claimSettlement: an amend requires expectedVersion (optimistic concurrency)',
        );
      }
      conditions.push(
        eq(boffMediaTournamentMatches.version, opts.expectedVersion),
      );
    }

    const [res] = await this.db
      .update(boffMediaTournamentMatches)
      .set(patch)
      .where(and(...conditions));

    return res.affectedRows > 0;
  }

  private cut?: CutConfirmations;
  claimCutConfirmation(match: TournamentMatch, smallCut: boolean) {
    this.cut ??= new CutConfirmations(this.db);
    return this.cut.confirm(match, smallCut);
  }

  claimSwissConfirmation(match: TournamentMatch) {
    return this.swissClaims.get(match);
  }

  // The normal case is a batch of independent tables. Compare the entire
  // validated snapshot in the UPDATE and only acknowledge a complete batch.
  // If any row changed, skip the batch and resolve callers individually under
  // row locks. Do not retry connection failures or other database errors.
  private readonly swissClaims = new RequestBatch<TournamentMatch, boolean>(
    async (requests) => {
      const m = boffMediaTournamentMatches;
      const patch = () => ({
        topScore: sql`${m.proposedTopScore}`,
        botScore: sql`${m.proposedBotScore}`,
        winnerParticipantId: sql`case when ${m.proposedTopScore} > ${m.proposedBotScore} then ${m.topParticipantId} when ${m.proposedTopScore} < ${m.proposedBotScore} then ${m.botParticipantId} else null end`,
        status: 'completed' as const,
        reportedAt: new Date(),
        version: sql`${m.version} + 1`,
        proposedByParticipantId: null,
        proposedTopScore: null,
        proposedBotScore: null,
        proposedGames: null,
        proposedAt: null,
        proposalExpiresAt: null,
        proposalState: null,
        judgeRequestedAt: null,
      });
      const open = and(
        eq(m.bracket, 'swiss'),
        isNull(m.nextMatchId),
        isNull(m.loserNextMatchId),
        eq(m.proposalState, 'pending'),
        inArray(m.status, ['live', 'ready']),
      );
      const ids = requests.map((p) => p.id);
      if (new Set(ids).size === ids.length) {
        const tuples = requests.map(
          (p) =>
            sql`(${p.id},${p.version},${p.topParticipantId},${p.botParticipantId},${p.proposedByParticipantId},${p.proposedTopScore},${p.proposedBotScore})`,
        );
        const predicate = and(
          open,
          inArray(m.id, ids),
          sql`(${m.id},${m.version},${m.topParticipantId},${m.botParticipantId},${m.proposedByParticipantId},${m.proposedTopScore},${m.proposedBotScore}) in (${sql.join(tuples, sql`,`)})`,
        );
        if (ids.length === 1) {
          const [result] = await this.db
            .update(m)
            .set(patch())
            .where(predicate);
          return [result.affectedRows === 1];
        }
        // Materialize the aggregate (no derived-table merge) and lock the
        // qualifying rows inside the UPDATE. Either all snapshots match or
        // none are written. No separate BEGIN/COMMIT round trips on success.
        const eligible = sql`(select n from (
          select count(*) as n from ${m} where ${predicate} for update
        ) as locked_proposals) = ${ids.length}`;
        const [result] = await this.db
          .update(m)
          .set(patch())
          .where(and(predicate, eligible));
        if (result.affectedRows === ids.length) return ids.map(() => true);
        if (result.affectedRows !== 0)
          throw new Error('Incomplete Swiss settlement');
      }
      return this.db.transaction(async (tx) => {
        const locked = await tx
          .select({
            id: m.id,
            version: m.version,
            topParticipantId: m.topParticipantId,
            botParticipantId: m.botParticipantId,
            proposedByParticipantId: m.proposedByParticipantId,
            proposedTopScore: m.proposedTopScore,
            proposedBotScore: m.proposedBotScore,
          })
          .from(m)
          .where(
            and(
              inArray(
                m.id,
                requests.map((p) => p.id),
              ),
              open,
            ),
          )
          .orderBy(m.id)
          .for('update');
        const available = new Map(locked.map((r) => [r.id, r]));
        const ids: number[] = [];
        const outcomes = requests.map((p) => {
          const current = available.get(p.id);
          if (
            !current ||
            current.version !== p.version ||
            current.topParticipantId !== p.topParticipantId ||
            current.botParticipantId !== p.botParticipantId ||
            current.proposedByParticipantId !== p.proposedByParticipantId ||
            current.proposedTopScore !== p.proposedTopScore ||
            current.proposedBotScore !== p.proposedBotScore
          )
            return false;
          available.delete(p.id);
          ids.push(p.id);
          return true;
        });
        if (ids.length) {
          const [result] = await tx
            .update(m)
            .set(patch())
            .where(inArray(m.id, ids));
          if (result.affectedRows !== ids.length)
            throw new Error('Incomplete Swiss settlement');
        }
        return outcomes;
      });
    },
    128,
  );

  async setMatchSlot(
    matchId: number,
    slot: MatchSlot,
    participantId: number,
  ): Promise<void> {
    const patch =
      slot === 'top'
        ? { topParticipantId: participantId }
        : { botParticipantId: participantId };
    await this.db
      .update(boffMediaTournamentMatches)
      .set(patch)
      .where(eq(boffMediaTournamentMatches.id, matchId));
  }

  async deleteMatches(tournamentId: number): Promise<void> {
    await this.db
      .delete(boffMediaTournamentMatches)
      .where(eq(boffMediaTournamentMatches.tournamentId, tournamentId));
  }

  async deleteMatchesByPhase(phaseId: number): Promise<void> {
    await this.db
      .delete(boffMediaTournamentMatches)
      .where(eq(boffMediaTournamentMatches.phaseId, phaseId));
  }

  /** Tag freshly-built (untagged) matches with the phase that generated them. */
  async assignOrphanMatchesToPhase(
    tournamentId: number,
    phaseId: number,
  ): Promise<void> {
    await this.db
      .update(boffMediaTournamentMatches)
      .set({ phaseId })
      .where(
        and(
          eq(boffMediaTournamentMatches.tournamentId, tournamentId),
          isNull(boffMediaTournamentMatches.phaseId),
        ),
      );
  }

  async listMatchesByPhase(phaseId: number): Promise<TournamentMatch[]> {
    return this.db
      .select()
      .from(boffMediaTournamentMatches)
      .where(eq(boffMediaTournamentMatches.phaseId, phaseId))
      .orderBy(
        boffMediaTournamentMatches.bracket,
        boffMediaTournamentMatches.roundNumber,
        boffMediaTournamentMatches.position,
      );
  }

  async setMatchStatus(id: number, status: MatchStatus): Promise<void> {
    await this.db
      .update(boffMediaTournamentMatches)
      .set({ status })
      .where(eq(boffMediaTournamentMatches.id, id));
  }

  // ── self-report proposals ─────────────────────────────────────────────────────
  /**
   * Atomically claim an open match for a new proposal (no active proposal,
   * match still playable). True when this call won the slot — a concurrent
   * rival proposal loses instead of silently overwriting.
   */
  claimProposal(match: TournamentMatch, values: ProposalValues) {
    return this.proposals.get({ match, values });
  }

  private readonly proposals = new RequestBatch<
    { match: TournamentMatch; values: ProposalValues },
    boolean
  >(async (requests) => {
    const m = boffMediaTournamentMatches;
    const patch = (updates: Map<number, ProposalValues>) => {
      const field = (key: keyof ProposalValues) => {
        const cases = Array.from(
          updates,
          ([id, values]) =>
            sql`when ${id} then ${sql.param(values[key], m[key])}`,
        );
        return sql`case ${m.id} ${sql.join(cases, sql` `)} end`;
      };
      return {
        proposalState: 'pending' as const,
        proposedByParticipantId: field('proposedByParticipantId'),
        proposedTopScore: field('proposedTopScore'),
        proposedBotScore: field('proposedBotScore'),
        proposedGames: field('proposedGames'),
        proposedAt: field('proposedAt'),
        proposalExpiresAt: field('proposalExpiresAt'),
      };
    };
    // Use one atomic compare-and-set for distinct, occupied matches. As in
    // Swiss settlement, lock the entire qualifying set before updating it.
    // A stale snapshot must never hide which of its neighbours succeeded.
    const ids = requests.map(({ match }) => match.id);
    if (
      new Set(ids).size === ids.length &&
      requests.every(
        ({ match }) =>
          match.topParticipantId != null && match.botParticipantId != null,
      )
    ) {
      const tuples = requests.map(
        ({ match: r }) =>
          sql`(${r.id},${r.version},${r.topParticipantId},${r.botParticipantId})`,
      );
      const predicate = and(
        inArray(m.id, ids),
        isNull(m.proposedByParticipantId),
        inArray(m.status, ['live', 'ready']),
        sql`(${m.id},${m.version},${m.topParticipantId},${m.botParticipantId}) in (${sql.join(tuples, sql`,`)})`,
      );
      const eligible =
        ids.length === 1
          ? undefined
          : sql`(select n from (
          select count(*) as n from ${m} where ${predicate} for update
        ) as locked_matches) = ${ids.length}`;
      const [result] = await this.db
        .update(m)
        .set(
          patch(
            new Map(requests.map(({ match, values }) => [match.id, values])),
          ),
        )
        .where(and(predicate, eligible));
      if (result.affectedRows === ids.length) return ids.map(() => true);
      if (result.affectedRows !== 0)
        throw new Error('Incomplete proposal batch');
      if (ids.length === 1) return [false];
    }
    return this.db.transaction(async (tx) => {
      const locked = await tx
        .select({
          id: m.id,
          top: m.topParticipantId,
          bot: m.botParticipantId,
          version: m.version,
        })
        .from(m)
        .where(
          and(
            inArray(
              m.id,
              requests.map((r) => r.match.id),
            ),
            isNull(m.proposedByParticipantId),
            inArray(m.status, ['live', 'ready']),
          ),
        )
        .orderBy(m.id)
        .for('update');
      const available = new Map(locked.map((row) => [row.id, row]));
      const updates = new Map<number, ProposalValues>();
      const outcomes = requests.map(({ match, values }) => {
        const current = available.get(match.id);
        if (
          !current ||
          current.version !== match.version ||
          current.top !== match.topParticipantId ||
          current.bot !== match.botParticipantId
        )
          return false;
        available.delete(match.id);
        updates.set(match.id, values);
        return true;
      });
      if (updates.size) {
        const [result] = await tx
          .update(m)
          .set(patch(updates))
          .where(inArray(m.id, [...updates.keys()]));
        if (result.affectedRows !== updates.size)
          throw new Error('Incomplete proposal batch');
      }
      return outcomes;
    });
  });

  /**
   * Atomically claim an expired pending proposal for auto-verification (state
   * flips pending→null so concurrent settlers can't double-finalize).
   */
  async claimExpiredProposal(matchId: number, now: Date): Promise<boolean> {
    const [res] = await this.db
      .update(boffMediaTournamentMatches)
      .set({ proposalState: null })
      .where(
        and(
          eq(boffMediaTournamentMatches.id, matchId),
          eq(boffMediaTournamentMatches.proposalState, 'pending'),
          isNull(boffMediaTournamentMatches.judgeRequestedAt),
          lt(boffMediaTournamentMatches.proposalExpiresAt, now),
          inArray(boffMediaTournamentMatches.status, ['ready', 'live']),
        ),
      );
    return res.affectedRows > 0;
  }

  /**
   * Atomically flip a still-pending proposal to disputed. Guarded the same way
   * as the claims above: an admin report or an expiry sweep that lands first
   * must not be re-opened into a dispute on an already-settled match.
   */
  async claimDispute(
    matchId: number,
    proposedByParticipantId: number,
    judgeRequestedAt: Date,
  ): Promise<boolean> {
    const [res] = await this.db
      .update(boffMediaTournamentMatches)
      .set({
        proposalState: 'disputed',
        // Escalation from a call to a dispute must keep the original wait.
        judgeRequestedAt: sql`coalesce(${boffMediaTournamentMatches.judgeRequestedAt}, ${sql.param(judgeRequestedAt, boffMediaTournamentMatches.judgeRequestedAt)})`,
      })
      .where(
        and(
          eq(boffMediaTournamentMatches.id, matchId),
          eq(boffMediaTournamentMatches.proposalState, 'pending'),
          eq(
            boffMediaTournamentMatches.proposedByParticipantId,
            proposedByParticipantId,
          ),
          inArray(boffMediaTournamentMatches.status, ['ready', 'live']),
        ),
      );
    return res.affectedRows > 0;
  }

  async listExpiredProposalMatches(
    tournamentId: number,
    now: Date,
  ): Promise<TournamentMatch[]> {
    return this.db
      .select()
      .from(boffMediaTournamentMatches)
      .where(
        and(
          eq(boffMediaTournamentMatches.tournamentId, tournamentId),
          eq(boffMediaTournamentMatches.proposalState, 'pending'),
          isNull(boffMediaTournamentMatches.judgeRequestedAt),
          lt(boffMediaTournamentMatches.proposalExpiresAt, now),
          inArray(boffMediaTournamentMatches.status, ['ready', 'live']),
        ),
      );
  }

  // ── match chat ────────────────────────────────────────────────────────────────
  private readonly systemMessages = new RequestBatch<
    { matchId: number; body: string },
    void
  >(async (rows) => {
    await this.db
      .insert(boffMediaTournamentMatchMessages)
      .values(rows.map((row) => ({ ...row, kind: 'sys' as const })));
    return rows.map(() => undefined);
  });
  addSystemMessage(matchId: number, body: string) {
    return this.systemMessages.get({ matchId, body });
  }

  async addMatchMessage(
    values: typeof boffMediaTournamentMatchMessages.$inferInsert,
  ): Promise<number> {
    const [res] = await this.db
      .insert(boffMediaTournamentMatchMessages)
      .values(values);
    return res.insertId;
  }

  async listMatchMessages(
    matchId: number,
    afterId = 0,
  ): Promise<TournamentMatchMessage[]> {
    return this.db
      .select()
      .from(boffMediaTournamentMatchMessages)
      .where(
        and(
          eq(boffMediaTournamentMatchMessages.matchId, matchId),
          sql`${boffMediaTournamentMatchMessages.id} > ${afterId}`,
        ),
      )
      .orderBy(boffMediaTournamentMatchMessages.id);
  }

  /** Tournaments the user has entered, newest first (for the profile panel). */
  async listByParticipantUser(userId: number): Promise<
    (TournamentListRow & {
      myParticipantId: number;
      myStatus: string;
    })[]
  > {
    const champ = alias(boffMediaTournamentParticipants, 'champ');
    const rows = await this.db
      .select({
        t: boffMediaTournaments,
        gameTitle: boffMediaGames.title,
        championName: champ.name,
        myParticipantId: boffMediaTournamentParticipants.id,
        myStatus: boffMediaTournamentParticipants.status,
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
      .leftJoin(champ, eq(boffMediaTournaments.championParticipantId, champ.id))
      .where(
        and(
          eq(boffMediaTournamentParticipants.userId, userId),
          this.visibleTo(userId),
          isNull(boffMediaTournaments.deletedAt),
        ),
      )
      .orderBy(desc(boffMediaTournaments.createdAt));
    return rows.map((r) => ({
      ...r.t,
      gameTitle: r.gameTitle,
      championName: r.championName,
      myParticipantId: r.myParticipantId,
      myStatus: r.myStatus,
    }));
  }

  // ── phases ──────────────────────────────────────────────────────────────────
  async createPhase(
    values: typeof boffMediaTournamentPhases.$inferInsert,
  ): Promise<number> {
    const [res] = await this.db
      .insert(boffMediaTournamentPhases)
      .values(values);
    return res.insertId;
  }

  async listPhases(tournamentId: number): Promise<TournamentPhase[]> {
    return this.db
      .select()
      .from(boffMediaTournamentPhases)
      .where(eq(boffMediaTournamentPhases.tournamentId, tournamentId))
      .orderBy(boffMediaTournamentPhases.phaseOrder);
  }

  async findPhase(id: number): Promise<TournamentPhase | undefined> {
    const [row] = await this.db
      .select()
      .from(boffMediaTournamentPhases)
      .where(eq(boffMediaTournamentPhases.id, id));
    return row;
  }

  async findLivePhase(
    tournamentId: number,
  ): Promise<TournamentPhase | undefined> {
    const [row] = await this.db
      .select()
      .from(boffMediaTournamentPhases)
      .where(
        and(
          eq(boffMediaTournamentPhases.tournamentId, tournamentId),
          eq(boffMediaTournamentPhases.status, 'live'),
        ),
      )
      .orderBy(boffMediaTournamentPhases.phaseOrder);
    return row;
  }

  async updatePhase(
    id: number,
    patch: Partial<typeof boffMediaTournamentPhases.$inferInsert>,
  ): Promise<void> {
    await this.db
      .update(boffMediaTournamentPhases)
      .set(patch)
      .where(eq(boffMediaTournamentPhases.id, id));
  }

  async deletePhase(id: number): Promise<void> {
    await this.db
      .delete(boffMediaTournamentPhases)
      .where(eq(boffMediaTournamentPhases.id, id));
  }

  // ── phase entrants ────────────────────────────────────────────────────────────
  async addPhaseEntrants(
    rows: (typeof boffMediaTournamentPhaseEntrants.$inferInsert)[],
  ): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(boffMediaTournamentPhaseEntrants).values(rows);
  }

  async clearPhaseEntrants(phaseId: number): Promise<void> {
    await this.db
      .delete(boffMediaTournamentPhaseEntrants)
      .where(eq(boffMediaTournamentPhaseEntrants.phaseId, phaseId));
  }

  async listPhaseEntrants(phaseId: number): Promise<TournamentPhaseEntrant[]> {
    return this.db
      .select()
      .from(boffMediaTournamentPhaseEntrants)
      .where(eq(boffMediaTournamentPhaseEntrants.phaseId, phaseId))
      .orderBy(boffMediaTournamentPhaseEntrants.seed);
  }

  /** All entrants across a tournament's phases (one query, grouped by caller). */
  async listPhaseEntrantsForTournament(
    tournamentId: number,
  ): Promise<TournamentPhaseEntrant[]> {
    return this.db
      .select({
        id: boffMediaTournamentPhaseEntrants.id,
        phaseId: boffMediaTournamentPhaseEntrants.phaseId,
        participantId: boffMediaTournamentPhaseEntrants.participantId,
        seed: boffMediaTournamentPhaseEntrants.seed,
        sourceRank: boffMediaTournamentPhaseEntrants.sourceRank,
        sourceRecord: boffMediaTournamentPhaseEntrants.sourceRecord,
        createdAt: boffMediaTournamentPhaseEntrants.createdAt,
      })
      .from(boffMediaTournamentPhaseEntrants)
      .innerJoin(
        boffMediaTournamentPhases,
        eq(
          boffMediaTournamentPhaseEntrants.phaseId,
          boffMediaTournamentPhases.id,
        ),
      )
      .where(eq(boffMediaTournamentPhases.tournamentId, tournamentId))
      .orderBy(boffMediaTournamentPhaseEntrants.seed);
  }

  /**
   * userId → public handle (username) for live accounts, in one query. Entrants
   * whose account was soft-deleted are simply absent, so they read as handle-less.
   */
  async findHandlesByUserIds(userIds: number[]): Promise<Map<number, string>> {
    const ids = [...new Set(userIds)];
    if (ids.length === 0) return new Map();
    const rows = await this.db
      .select({ id: boffMediaUsers.id, username: boffMediaUsers.username })
      .from(boffMediaUsers)
      .where(
        and(inArray(boffMediaUsers.id, ids), isNull(boffMediaUsers.deletedAt)),
      );
    return new Map(rows.map((r) => [r.id, r.username]));
  }

  // ── users (display defaults for self-registration) ───────────────────────────
  async findUserBasic(
    userId: number,
  ): Promise<{ username: string; profilePicture: string | null } | undefined> {
    const [row] = await this.db
      .select({
        username: boffMediaUsers.username,
        profilePicture: boffMediaUsers.profilePicture,
      })
      .from(boffMediaUsers)
      .where(eq(boffMediaUsers.id, userId));
    return row;
  }
}
