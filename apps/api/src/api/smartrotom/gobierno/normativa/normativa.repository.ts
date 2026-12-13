import { Injectable, Inject } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { asc, eq } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  gobiernoNormativa,
  GobiernoNormativa,
} from '@/_db/schema/SmartRotomGobierno';

@Injectable()
export class NormativaRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  async list(): Promise<GobiernoNormativa[]> {
    return this.db
      .select()
      .from(gobiernoNormativa)
      .orderBy(asc(gobiernoNormativa.titleNumber), asc(gobiernoNormativa.id));
  }

  async findById(id: number): Promise<GobiernoNormativa | null> {
    const rows = await this.db
      .select()
      .from(gobiernoNormativa)
      .where(eq(gobiernoNormativa.id, id));
    return rows[0] ?? null;
  }

  async findByNumber(number: string): Promise<GobiernoNormativa | null> {
    const rows = await this.db
      .select()
      .from(gobiernoNormativa)
      .where(eq(gobiernoNormativa.number, number));
    return rows[0] ?? null;
  }

  /** The stored name of a title, if any article already belongs to it. */
  async findTitleName(titleNumber: number): Promise<string | null> {
    const rows = await this.db
      .select({ titleName: gobiernoNormativa.titleName })
      .from(gobiernoNormativa)
      .where(eq(gobiernoNormativa.titleNumber, titleNumber))
      .limit(1);
    return rows[0]?.titleName ?? null;
  }

  async create(data: {
    titleNumber: number;
    titleName: string;
    number: string;
    name: string;
    text: string;
    sanction: string | null;
  }): Promise<GobiernoNormativa> {
    const result = await this.db.insert(gobiernoNormativa).values(data);
    return (await this.findById(result[0].insertId)) as GobiernoNormativa;
  }

  async update(
    id: number,
    data: { name?: string; text?: string; sanction?: string | null },
  ): Promise<GobiernoNormativa | null> {
    const set: Record<string, unknown> = {};
    if (data.name !== undefined) set.name = data.name;
    if (data.text !== undefined) set.text = data.text;
    if (data.sanction !== undefined) set.sanction = data.sanction;
    if (Object.keys(set).length > 0) {
      await this.db
        .update(gobiernoNormativa)
        .set(set)
        .where(eq(gobiernoNormativa.id, id));
    }
    return this.findById(id);
  }
}
