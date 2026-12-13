import { Injectable, Inject } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  gobiernoConsultas,
  gobiernoConsultaVotos,
  GobiernoConsulta,
} from '@/_db/schema/SmartRotomGobierno';
import { generateGobCode } from '../_shared/code.util';

const LIST_CAP = 100;

@Injectable()
export class ConsultasRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  async list(): Promise<GobiernoConsulta[]> {
    return this.db
      .select()
      .from(gobiernoConsultas)
      .orderBy(desc(gobiernoConsultas.createdAt), desc(gobiernoConsultas.id))
      .limit(LIST_CAP);
  }

  async find(id: number): Promise<GobiernoConsulta | null> {
    const rows = await this.db
      .select()
      .from(gobiernoConsultas)
      .where(eq(gobiernoConsultas.id, id));
    return rows[0] ?? null;
  }

  async create(data: {
    question: string;
    context: string;
    options: string[];
    expiresAt: Date;
    createdByUuid: string;
  }): Promise<GobiernoConsulta> {
    const result = await this.db.insert(gobiernoConsultas).values({
      code: generateGobCode('CON'),
      question: data.question,
      context: data.context,
      options: data.options,
      expiresAt: data.expiresAt,
      createdByUuid: data.createdByUuid,
    });
    return (await this.find(result[0].insertId)) as GobiernoConsulta;
  }

  /** Flips open -> closed. False when it was already closed (a race loses cleanly). */
  async close(id: number): Promise<boolean> {
    const result = await this.db
      .update(gobiernoConsultas)
      .set({ status: 'closed' })
      .where(
        and(eq(gobiernoConsultas.id, id), eq(gobiernoConsultas.status, 'open')),
      );
    return (result[0].affectedRows ?? 0) > 0;
  }

  /** Votes per option, per consulta: aggregates only, never a voter. */
  async countVotes(
    consultaIds: number[],
  ): Promise<Map<number, Map<number, number>>> {
    const out = new Map<number, Map<number, number>>();
    if (consultaIds.length === 0) return out;
    const rows = await this.db
      .select({
        consultaId: gobiernoConsultaVotos.consultaId,
        choice: gobiernoConsultaVotos.choice,
        votes: sql<number>`count(*)`,
      })
      .from(gobiernoConsultaVotos)
      .where(inArray(gobiernoConsultaVotos.consultaId, consultaIds))
      .groupBy(gobiernoConsultaVotos.consultaId, gobiernoConsultaVotos.choice);
    for (const r of rows) {
      const per = out.get(r.consultaId) ?? new Map<number, number>();
      per.set(r.choice, Number(r.votes));
      out.set(r.consultaId, per);
    }
    return out;
  }

  /** The viewer's own choice per consulta (consultaId -> choice). */
  async votesOf(
    voterUuid: string,
    consultaIds: number[],
  ): Promise<Map<number, number>> {
    if (consultaIds.length === 0) return new Map();
    const rows = await this.db
      .select({
        consultaId: gobiernoConsultaVotos.consultaId,
        choice: gobiernoConsultaVotos.choice,
      })
      .from(gobiernoConsultaVotos)
      .where(
        and(
          eq(gobiernoConsultaVotos.voterUuid, voterUuid),
          inArray(gobiernoConsultaVotos.consultaId, consultaIds),
        ),
      );
    return new Map(rows.map((r) => [r.consultaId, r.choice]));
  }

  /** One row per citizen (UNIQUE consulta+voter): a second vote replaces the first. */
  async upsertVote(
    consultaId: number,
    voterUuid: string,
    choice: number,
  ): Promise<void> {
    await this.db
      .insert(gobiernoConsultaVotos)
      .values({ consultaId, voterUuid, choice })
      .onDuplicateKeyUpdate({ set: { choice } });
  }
}
