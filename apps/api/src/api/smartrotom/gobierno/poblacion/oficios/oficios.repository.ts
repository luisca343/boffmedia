import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  gobiernoOficios,
  gobiernoOficiosServidor,
  type GobiernoOficio,
  type GobiernoOficioServidor,
} from '@/_db/schema/SmartRotomGobierno';
import type { OficioId } from './oficios.constants';

@Injectable()
export class OficiosRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  /** Every row, held or taken away: one per person and trade, so the list stays short. */
  async list(): Promise<GobiernoOficio[]> {
    return this.db
      .select()
      .from(gobiernoOficios)
      .orderBy(asc(gobiernoOficios.grantedAt));
  }

  async listServer(): Promise<GobiernoOficioServidor[]> {
    return this.db.select().from(gobiernoOficiosServidor);
  }

  async forPerson(uuid: string): Promise<GobiernoOficio[]> {
    return this.db
      .select()
      .from(gobiernoOficios)
      .where(eq(gobiernoOficios.uuid, uuid));
  }

  async grant(uuid: string, oficio: OficioId, by: string): Promise<void> {
    const granted = {
      active: true,
      grantedBy: by,
      grantedAt: new Date(),
      revokedBy: null,
      revokedAt: null,
      appliedAt: null,
    };
    await this.db
      .insert(gobiernoOficios)
      .values({ uuid, oficio, ...granted })
      .onDuplicateKeyUpdate({ set: granted });
  }

  async revoke(uuid: string, oficio: OficioId, by: string): Promise<void> {
    await this.db
      .update(gobiernoOficios)
      .set({
        active: false,
        revokedBy: by,
        revokedAt: new Date(),
        appliedAt: null,
      })
      .where(
        and(eq(gobiernoOficios.uuid, uuid), eq(gobiernoOficios.oficio, oficio)),
      );
  }

  /**
   * Writes whether the game server has the change. Only while the row still says what the server was told: a change
   * made in between stays as waiting.
   */
  async setApplied(
    uuid: string,
    oficio: OficioId,
    active: boolean,
    appliedAt: Date | null,
  ): Promise<void> {
    await this.db
      .update(gobiernoOficios)
      .set({ appliedAt })
      .where(
        and(
          eq(gobiernoOficios.uuid, uuid),
          eq(gobiernoOficios.oficio, oficio),
          eq(gobiernoOficios.active, active),
          appliedAt ? isNull(gobiernoOficios.appliedAt) : undefined,
        ),
      );
  }

  /**
   * The first time the game server reports a trade, whoever already had it there is taken in as they are. The row of
   * `gobiernoOficiosServidor` is what makes it happen once: a second attempt collides with it and imports nobody.
   * Whoever already has a row here keeps it, held or taken away. Answers who was taken in.
   */
  async importOnce(
    oficio: OficioId,
    uuids: readonly string[],
  ): Promise<string[]> {
    return this.db.transaction(async (tx) => {
      const [marker] = await tx
        .insert(gobiernoOficiosServidor)
        .ignore()
        .values({ oficio });
      if (marker.affectedRows === 0) return [];
      const imported: string[] = [];
      const now = new Date();
      for (const uuid of uuids) {
        const [row] = await tx.insert(gobiernoOficios).ignore().values({
          uuid,
          oficio,
          active: true,
          grantedBy: null,
          grantedAt: now,
          appliedAt: now,
        });
        if (row.affectedRows > 0) imported.push(uuid);
      }
      return imported;
    });
  }

  async touchServer(oficio: OficioId): Promise<void> {
    await this.db
      .update(gobiernoOficiosServidor)
      .set({ checkedAt: new Date() })
      .where(eq(gobiernoOficiosServidor.oficio, oficio));
  }
}
