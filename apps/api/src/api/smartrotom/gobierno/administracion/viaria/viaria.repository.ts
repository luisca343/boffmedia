import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  gobiernoActivos,
  gobiernoCarteles,
  gobiernoVias,
  GobiernoActivo,
  GobiernoVia,
} from '@/_db/schema/SmartRotomGobierno';

export interface ViaWriteData {
  code?: string;
  name?: string;
  category?: GobiernoVia['category'];
  ownership?: GobiernoVia['ownership'];
  requestedSpeed?: number | null;
}

export interface ActivoWriteData {
  type?: GobiernoActivo['type'];
  segmentKey?: string;
  positionPercent?: number;
  direction?: GobiernoActivo['direction'];
  state?: GobiernoActivo['state'];
  signId?: number | null;
}

@Injectable()
export class ViariaRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  // ==================== VÍAS ====================

  async listVias(category?: GobiernoVia['category']): Promise<GobiernoVia[]> {
    const where = category
      ? and(isNull(gobiernoVias.deletedAt), eq(gobiernoVias.category, category))
      : isNull(gobiernoVias.deletedAt);
    return this.db
      .select()
      .from(gobiernoVias)
      .where(where)
      .orderBy(asc(gobiernoVias.code));
  }

  /** Active rows only: a withdrawn road is not found. */
  async findVia(id: number): Promise<GobiernoVia | null> {
    const rows = await this.db
      .select()
      .from(gobiernoVias)
      .where(and(eq(gobiernoVias.id, id), isNull(gobiernoVias.deletedAt)));
    return rows[0] ?? null;
  }

  /** Any row with this code, withdrawn or not: the code stays reserved. */
  async findViaByCode(code: string): Promise<GobiernoVia | null> {
    const rows = await this.db
      .select()
      .from(gobiernoVias)
      .where(eq(gobiernoVias.code, code));
    return rows[0] ?? null;
  }

  async insertVia(
    data: Required<ViaWriteData>,
    actorUuid: string,
  ): Promise<number> {
    const result = await this.db.insert(gobiernoVias).values({
      code: data.code,
      name: data.name,
      category: data.category,
      ownership: data.ownership,
      requestedSpeed: data.requestedSpeed,
      createdByUuid: actorUuid,
    });
    return result[0].insertId;
  }

  /**
   * Conditional write: the row is changed only if it still carries the revision the caller read.
   * Returns false when another write got there first.
   */
  async updateViaIfRevision(
    id: number,
    revision: Date,
    data: ViaWriteData,
    newRevision: Date,
  ): Promise<boolean> {
    const result = await this.db
      .update(gobiernoVias)
      .set({ ...data, updatedAt: newRevision })
      .where(
        and(eq(gobiernoVias.id, id), eq(gobiernoVias.updatedAt, revision)),
      );
    return result[0].affectedRows === 1;
  }

  async withdrawViaIfRevision(
    id: number,
    revision: Date,
    now: Date,
  ): Promise<boolean> {
    const result = await this.db
      .update(gobiernoVias)
      .set({ deletedAt: now, updatedAt: now })
      .where(
        and(eq(gobiernoVias.id, id), eq(gobiernoVias.updatedAt, revision)),
      );
    return result[0].affectedRows === 1;
  }

  // ==================== ACTIVOS ====================

  async listActivos(segmentKey?: string): Promise<GobiernoActivo[]> {
    const where = segmentKey
      ? and(
          isNull(gobiernoActivos.deletedAt),
          eq(gobiernoActivos.segmentKey, segmentKey),
        )
      : isNull(gobiernoActivos.deletedAt);
    return this.db
      .select()
      .from(gobiernoActivos)
      .where(where)
      .orderBy(asc(gobiernoActivos.id));
  }

  async findActivo(id: number): Promise<GobiernoActivo | null> {
    const rows = await this.db
      .select()
      .from(gobiernoActivos)
      .where(
        and(eq(gobiernoActivos.id, id), isNull(gobiernoActivos.deletedAt)),
      );
    return rows[0] ?? null;
  }

  async insertActivo(
    data: Required<Omit<ActivoWriteData, 'signId'>> & { signId: number | null },
    actorUuid: string,
  ): Promise<number> {
    const result = await this.db.insert(gobiernoActivos).values({
      type: data.type,
      segmentKey: data.segmentKey,
      positionPercent: data.positionPercent,
      direction: data.direction,
      state: data.state,
      signId: data.signId,
      createdByUuid: actorUuid,
    });
    return result[0].insertId;
  }

  async updateActivoIfRevision(
    id: number,
    revision: Date,
    data: ActivoWriteData,
    newRevision: Date,
  ): Promise<boolean> {
    const result = await this.db
      .update(gobiernoActivos)
      .set({ ...data, updatedAt: newRevision })
      .where(
        and(
          eq(gobiernoActivos.id, id),
          eq(gobiernoActivos.updatedAt, revision),
        ),
      );
    return result[0].affectedRows === 1;
  }

  async withdrawActivoIfRevision(
    id: number,
    revision: Date,
    now: Date,
  ): Promise<boolean> {
    const result = await this.db
      .update(gobiernoActivos)
      .set({ deletedAt: now, updatedAt: now })
      .where(
        and(
          eq(gobiernoActivos.id, id),
          eq(gobiernoActivos.updatedAt, revision),
        ),
      );
    return result[0].affectedRows === 1;
  }

  /** Whether a sign with this id exists (the asset's optional cartel link). */
  async signExists(id: number): Promise<boolean> {
    const rows = await this.db
      .select({ id: gobiernoCarteles.id })
      .from(gobiernoCarteles)
      .where(eq(gobiernoCarteles.id, id));
    return rows.length > 0;
  }
}
