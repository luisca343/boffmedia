import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { ResultSetHeader } from 'mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  dungeonRunPlayers,
  dungeonRuns,
} from '@/_db/schema/SmartRotomDungeons';
import { DungeonRankingEntry } from '../entities/dungeon-ranking-entry.entity';
import { DungeonBestRun } from '../entities/dungeon-player-stats.entity';
import { DungeonRecentRun } from '../entities/dungeon-recent-run.entity';
import {
  DungeonParticipantRow,
  DungeonRunRow,
  IDungeonsRepository,
} from './interfaces/dungeons.repository.interface';

/** Fastest *completed* run — an abandoned run's clock says nothing about skill. */
const BEST_TIME = sql<
  number | null
>`MIN(CASE WHEN ${dungeonRuns.completada} THEN ${dungeonRuns.duracionMs} END)`;
const COMPLETED = sql<number>`COALESCE(SUM(${dungeonRuns.completada}), 0)`;
const BEST_STAGE = sql<number>`COALESCE(MAX(${dungeonRuns.etapaFinal}), 0)`;
const RUNS = sql<number>`COUNT(DISTINCT ${dungeonRunPlayers.runId})`;

@Injectable()
export class DungeonsRepository implements IDungeonsRepository {
  constructor(
    @Inject(DRIZZLE) private db: MySql2Database<Record<string, never>>,
  ) {}

  // MariaDB stores JSON as LONGTEXT, so the driver can hand back a raw string
  // instead of a parsed array — normalise both shapes (as PcMarksRepository does).
  private parseCurses(value: string[] | string | null): string[] {
    if (Array.isArray(value)) return value.filter((c) => typeof c === 'string');
    if (typeof value === 'string') {
      try {
        const parsed: unknown = JSON.parse(value);
        return Array.isArray(parsed)
          ? parsed.filter((c): c is string => typeof c === 'string')
          : [];
      } catch {
        return [];
      }
    }
    return [];
  }

  async saveRun(
    run: DungeonRunRow,
    participants: DungeonParticipantRow[],
  ): Promise<{ insertId: number }> {
    return await this.db.transaction(async (tx) => {
      const result = (await tx
        .insert(dungeonRuns)
        .values(run)) as unknown as ResultSetHeader[];
      const insertId = result[0].insertId;

      if (participants.length > 0) {
        await tx
          .insert(dungeonRunPlayers)
          .values(participants.map((p) => ({ ...p, runId: insertId })));
      }

      return { insertId };
    });
  }

  /**
   * One row per player across every run they were in. Ranking is completions first, then
   * how deep they got, then how fast — a player who has never completed a run sorts below
   * everyone who has, regardless of their clock (hence the nulls-last term).
   */
  async findTopPlayers(limit: number = 10): Promise<DungeonRankingEntry[]> {
    const rows = await this.db
      .select({
        uuid: dungeonRunPlayers.uuid,
        nombre:
          sql<string>`SUBSTRING_INDEX(GROUP_CONCAT(${dungeonRunPlayers.nombre} ORDER BY ${dungeonRunPlayers.runId} DESC), ',', 1)`.as(
            'nombre',
          ),
        partidas: RUNS.as('partidas'),
        completadas: COMPLETED.as('completadas'),
        mejorEtapa: BEST_STAGE.as('mejorEtapa'),
        mejorPisos:
          sql<number>`COALESCE(MAX(${dungeonRuns.pisosSuperados}), 0)`.as(
            'mejorPisos',
          ),
        mejorTiempoMs: BEST_TIME.as('mejorTiempoMs'),
        muertes: sql<number>`COALESCE(SUM(${dungeonRunPlayers.muertes}), 0)`.as(
          'muertes',
        ),
        abandonos:
          sql<number>`COALESCE(SUM(${dungeonRunPlayers.abandono}), 0)`.as(
            'abandonos',
          ),
      })
      .from(dungeonRunPlayers)
      .innerJoin(dungeonRuns, eq(dungeonRuns.id, dungeonRunPlayers.runId))
      .groupBy(dungeonRunPlayers.uuid)
      .orderBy(
        desc(COMPLETED),
        desc(BEST_STAGE),
        asc(sql`${BEST_TIME} IS NULL`),
        asc(BEST_TIME),
        desc(RUNS),
      )
      .limit(limit);

    return rows.map((row, index) => ({
      rank: index + 1,
      uuid: row.uuid,
      nombre: row.nombre,
      partidas: Number(row.partidas) || 0,
      completadas: Number(row.completadas) || 0,
      mejorEtapa: Number(row.mejorEtapa) || 0,
      mejorPisos: Number(row.mejorPisos) || 0,
      mejorTiempoMs:
        row.mejorTiempoMs === null ? null : Number(row.mejorTiempoMs),
      muertes: Number(row.muertes) || 0,
      abandonos: Number(row.abandonos) || 0,
    }));
  }

  /**
   * The player's newest runs, newest first. The filter rides drp_uuid_idx and the run
   * join is by primary key, so only this player's rows are sorted. Party names come from
   * the same participants table (a second query by drp_run_idx), not from rotom_users.
   */
  async findRecentRuns(
    uuid: string,
    limit: number,
  ): Promise<DungeonRecentRun[]> {
    const rows = await this.db
      .select({
        runId: dungeonRuns.id,
        etapaFinal: dungeonRuns.etapaFinal,
        pisosSuperados: dungeonRuns.pisosSuperados,
        completada: dungeonRuns.completada,
        duracionMs: dungeonRuns.duracionMs,
        muertes: dungeonRunPlayers.muertes,
        abandono: dungeonRunPlayers.abandono,
        fecha: dungeonRuns.fecha,
      })
      .from(dungeonRunPlayers)
      .innerJoin(dungeonRuns, eq(dungeonRuns.id, dungeonRunPlayers.runId))
      .where(eq(dungeonRunPlayers.uuid, uuid))
      .orderBy(desc(dungeonRuns.fecha), desc(dungeonRuns.id))
      .limit(limit);

    if (rows.length === 0) return [];

    const members = await this.db
      .select({
        runId: dungeonRunPlayers.runId,
        nombre: dungeonRunPlayers.nombre,
      })
      .from(dungeonRunPlayers)
      .where(
        inArray(
          dungeonRunPlayers.runId,
          rows.map((r) => r.runId),
        ),
      )
      .orderBy(asc(dungeonRunPlayers.id));

    const partyByRun = new Map<number, string[]>();
    for (const m of members) {
      const list = partyByRun.get(m.runId) ?? [];
      list.push(m.nombre);
      partyByRun.set(m.runId, list);
    }

    return rows.map(({ runId, ...row }) => ({
      ...row,
      duracionMs: Number(row.duracionMs),
      party: partyByRun.get(runId) ?? [],
    }));
  }

  async findBestRun(uuid: string): Promise<DungeonBestRun | null> {
    const rows = await this.db
      .select({
        etapaInicial: dungeonRuns.etapaInicial,
        etapaFinal: dungeonRuns.etapaFinal,
        pisosSuperados: dungeonRuns.pisosSuperados,
        completada: dungeonRuns.completada,
        duracionMs: dungeonRuns.duracionMs,
        maldiciones: dungeonRuns.maldiciones,
        fecha: dungeonRuns.fecha,
      })
      .from(dungeonRunPlayers)
      .innerJoin(dungeonRuns, eq(dungeonRuns.id, dungeonRunPlayers.runId))
      .where(eq(dungeonRunPlayers.uuid, uuid))
      .orderBy(
        desc(dungeonRuns.completada),
        desc(dungeonRuns.etapaFinal),
        desc(dungeonRuns.pisosSuperados),
        asc(dungeonRuns.duracionMs),
      )
      .limit(1);

    if (rows.length === 0) return null;

    const row = rows[0];
    return {
      ...row,
      duracionMs: Number(row.duracionMs),
      maldiciones: this.parseCurses(row.maldiciones),
    };
  }

  /**
   * Compute the player's aggregated stats and rank. Rank is calculated by counting
   * how many distinct players rank higher using the same ordering: completions first,
   * stage depth, then speed. NULL times sort last (below all completed times).
   * Ties: two players with identical stats get adjacent ranks (no rank skipping).
   */
  async findPlayerStatsWithRank(
    uuid: string,
  ): Promise<
    (DungeonRankingEntry & { mejorPartida: DungeonBestRun | null }) | null
  > {
    // Compute the player's aggregated stats
    const statsRows = await this.db
      .select({
        uuid: dungeonRunPlayers.uuid,
        nombre:
          sql<string>`SUBSTRING_INDEX(GROUP_CONCAT(${dungeonRunPlayers.nombre} ORDER BY ${dungeonRunPlayers.runId} DESC), ',', 1)`.as(
            'nombre',
          ),
        partidas: RUNS.as('partidas'),
        completadas: COMPLETED.as('completadas'),
        mejorEtapa: BEST_STAGE.as('mejorEtapa'),
        mejorPisos:
          sql<number>`COALESCE(MAX(${dungeonRuns.pisosSuperados}), 0)`.as(
            'mejorPisos',
          ),
        mejorTiempoMs: BEST_TIME.as('mejorTiempoMs'),
        muertes: sql<number>`COALESCE(SUM(${dungeonRunPlayers.muertes}), 0)`.as(
          'muertes',
        ),
        abandonos:
          sql<number>`COALESCE(SUM(${dungeonRunPlayers.abandono}), 0)`.as(
            'abandonos',
          ),
      })
      .from(dungeonRunPlayers)
      .innerJoin(dungeonRuns, eq(dungeonRuns.id, dungeonRunPlayers.runId))
      .where(eq(dungeonRunPlayers.uuid, uuid))
      .groupBy(dungeonRunPlayers.uuid);

    if (statsRows.length === 0) return null;

    const statsRow = statsRows[0];

    // Compute the player's rank: count how many distinct players rank higher.
    // Uses the same ordering as findTopPlayers: completed runs (desc), best stage (desc),
    // times available (asc NULL), then speed (asc).
    const rankRows = await this.db
      .select({
        rank: sql<number>`CAST(1 + COUNT(DISTINCT ranked_players.uuid) AS UNSIGNED)`.as(
          'rank',
        ),
      })
      .from(
        this.db
          .select({
            uuid: dungeonRunPlayers.uuid,
            completadas: COMPLETED,
            mejorEtapa: BEST_STAGE,
            mejorTiempoMs: BEST_TIME,
            partidas: RUNS,
          })
          .from(dungeonRunPlayers)
          .innerJoin(dungeonRuns, eq(dungeonRuns.id, dungeonRunPlayers.runId))
          .groupBy(dungeonRunPlayers.uuid)
          .as('ranked_players'),
      )
      .where(
        sql`(ranked_players.completadas > ${Number(statsRow.completadas) || 0}
          OR (ranked_players.completadas = ${Number(statsRow.completadas) || 0}
            AND ranked_players.mejorEtapa > ${Number(statsRow.mejorEtapa) || 0})
          OR (ranked_players.completadas = ${Number(statsRow.completadas) || 0}
            AND ranked_players.mejorEtapa = ${Number(statsRow.mejorEtapa) || 0}
            AND ranked_players.mejorTiempoMs IS NOT NULL
            AND ${
              statsRow.mejorTiempoMs !== null
                ? sql`ranked_players.mejorTiempoMs < ${Number(statsRow.mejorTiempoMs)}`
                : sql`1=1`
            }))`,
      );

    const rankRow = rankRows[0];
    const mejorPartida = await this.findBestRun(uuid);

    return {
      rank: Number(rankRow?.rank ?? 1),
      uuid: statsRow.uuid,
      nombre: statsRow.nombre,
      partidas: Number(statsRow.partidas) || 0,
      completadas: Number(statsRow.completadas) || 0,
      mejorEtapa: Number(statsRow.mejorEtapa) || 0,
      mejorPisos: Number(statsRow.mejorPisos) || 0,
      mejorTiempoMs:
        statsRow.mejorTiempoMs === null ? null : Number(statsRow.mejorTiempoMs),
      muertes: Number(statsRow.muertes) || 0,
      abandonos: Number(statsRow.abandonos) || 0,
      mejorPartida,
    };
  }
}
