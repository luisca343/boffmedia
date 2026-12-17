import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  gobiernoIncidencias,
  gobiernoObraHistorial,
  gobiernoObras,
  GobiernoIncidencia,
  GobiernoObra,
  GobiernoObraHistorial,
} from '@/_db/schema/SmartRotomGobierno';

/** States in which a work still holds its incident open. */
export const OBRA_ACTIVE_STATES = [
  'programada',
  'en_curso',
  'en_pausa',
] as const;

export interface IncidenciaWriteData {
  title?: string;
  priority?: GobiernoIncidencia['priority'];
  description?: string;
  evidenceText?: string | null;
  evidenceUrl?: string | null;
  cutConfirmed?: boolean;
  state?: GobiernoIncidencia['state'];
  openKey?: string | null;
}

export interface NewIncidencia {
  title: string;
  priority: GobiernoIncidencia['priority'];
  segmentKey: string;
  assetId: number | null;
  anomaly: GobiernoIncidencia['anomaly'];
  description: string;
  evidenceText: string | null;
  evidenceUrl: string | null;
  cutConfirmed: boolean;
  openKey: string | null;
}

export interface NewObra {
  action: string;
  segmentKey: string;
  origin: GobiernoObra['origin'];
  incidentId: number | null;
  plannedStart: Date;
  plannedEnd: Date;
  reason: string;
  closesRoad: boolean;
  closureDirection: GobiernoObra['closureDirection'];
  openIssueKey: string | null;
}

@Injectable()
export class IncidenciasRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  // ==================== INCIDENCIAS ====================

  async listIncidencias(filter: {
    state?: GobiernoIncidencia['state'];
    segmentKey?: string;
  }): Promise<GobiernoIncidencia[]> {
    const conds = [];
    if (filter.state) conds.push(eq(gobiernoIncidencias.state, filter.state));
    if (filter.segmentKey) {
      conds.push(eq(gobiernoIncidencias.segmentKey, filter.segmentKey));
    }
    return this.db
      .select()
      .from(gobiernoIncidencias)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(gobiernoIncidencias.createdAt));
  }

  async findIncidencia(id: number): Promise<GobiernoIncidencia | null> {
    const rows = await this.db
      .select()
      .from(gobiernoIncidencias)
      .where(eq(gobiernoIncidencias.id, id));
    return rows[0] ?? null;
  }

  /** The open report (if any) that holds this dedupe key. Resolved reports hold none. */
  async findOpenIncidenciaByKey(
    key: string,
  ): Promise<GobiernoIncidencia | null> {
    const rows = await this.db
      .select()
      .from(gobiernoIncidencias)
      .where(eq(gobiernoIncidencias.openKey, key));
    return rows[0] ?? null;
  }

  async insertIncidencia(
    data: NewIncidencia,
    actorUuid: string,
  ): Promise<number> {
    const result = await this.db.insert(gobiernoIncidencias).values({
      ...data,
      createdByUuid: actorUuid,
    });
    return result[0].insertId;
  }

  async updateIncidenciaIfRevision(
    id: number,
    revision: Date,
    data: IncidenciaWriteData,
    newRevision: Date,
  ): Promise<boolean> {
    const result = await this.db
      .update(gobiernoIncidencias)
      .set({ ...data, updatedAt: newRevision })
      .where(
        and(
          eq(gobiernoIncidencias.id, id),
          eq(gobiernoIncidencias.updatedAt, revision),
        ),
      );
    return result[0].affectedRows === 1;
  }

  /** Works that still hold this incident open (programada, en curso or en pausa). */
  async countActiveObrasOfIncidencia(incidentId: number): Promise<number> {
    const rows = await this.db
      .select({ id: gobiernoObras.id })
      .from(gobiernoObras)
      .where(
        and(
          eq(gobiernoObras.incidentId, incidentId),
          inArray(gobiernoObras.state, [...OBRA_ACTIVE_STATES]),
        ),
      );
    return rows.length;
  }

  // ==================== OBRAS ====================

  async listObras(filter: {
    state?: GobiernoObra['state'];
    segmentKey?: string;
  }): Promise<GobiernoObra[]> {
    const conds = [];
    if (filter.state) conds.push(eq(gobiernoObras.state, filter.state));
    if (filter.segmentKey)
      conds.push(eq(gobiernoObras.segmentKey, filter.segmentKey));
    return this.db
      .select()
      .from(gobiernoObras)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(gobiernoObras.createdAt));
  }

  async findObra(id: number): Promise<GobiernoObra | null> {
    const rows = await this.db
      .select()
      .from(gobiernoObras)
      .where(eq(gobiernoObras.id, id));
    return rows[0] ?? null;
  }

  async findActiveObraByIssueKey(key: string): Promise<GobiernoObra | null> {
    const rows = await this.db
      .select()
      .from(gobiernoObras)
      .where(eq(gobiernoObras.openIssueKey, key));
    return rows[0] ?? null;
  }

  async listObraHistorial(workId: number): Promise<GobiernoObraHistorial[]> {
    return this.db
      .select()
      .from(gobiernoObraHistorial)
      .where(eq(gobiernoObraHistorial.workId, workId))
      .orderBy(gobiernoObraHistorial.id);
  }

  /** Creates the work and its first history row in one transaction. */
  async insertObraWithHistory(
    data: NewObra,
    actorUuid: string,
  ): Promise<number> {
    return this.db.transaction(async (tx) => {
      const result = await tx.insert(gobiernoObras).values({
        ...data,
        state: 'programada',
        createdByUuid: actorUuid,
      });
      const id = result[0].insertId;
      await tx.insert(gobiernoObraHistorial).values({
        workId: id,
        actorUuid,
        fromState: null,
        toState: 'programada',
        reason: data.reason,
      });
      return id;
    });
  }

  /**
   * Moves a work to its next state only if the row still carries the revision the caller read
   * and is still in `from`. The history row is written in the same transaction, or not at all.
   */
  async transitionObraIfRevision(
    id: number,
    revision: Date,
    move: {
      from: GobiernoObra['state'];
      to: GobiernoObra['state'];
      openIssueKey: string | null;
      reason: string | null;
      actorUuid: string;
      now: Date;
    },
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const result = await tx
        .update(gobiernoObras)
        .set({
          state: move.to,
          openIssueKey: move.openIssueKey,
          updatedAt: move.now,
        })
        .where(
          and(
            eq(gobiernoObras.id, id),
            eq(gobiernoObras.updatedAt, revision),
            eq(gobiernoObras.state, move.from),
          ),
        );
      if (result[0].affectedRows !== 1) return false;
      await tx.insert(gobiernoObraHistorial).values({
        workId: id,
        actorUuid: move.actorUuid,
        fromState: move.from,
        toState: move.to,
        reason: move.reason,
      });
      return true;
    });
  }
}
