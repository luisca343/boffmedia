import { Injectable, Inject } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, desc, eq } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { rotomNoteCaptures } from '@/_db/schema/SmartRotomDocuments';
import {
  INoteCapturesRepository,
  NewNoteCapture,
  NoteCaptureRow,
} from './interfaces/note-captures.repository.interface';

const COLUMNS = {
  id: rotomNoteCaptures.id,
  text: rotomNoteCaptures.text,
  source: rotomNoteCaptures.source,
  x: rotomNoteCaptures.x,
  y: rotomNoteCaptures.y,
  z: rotomNoteCaptures.z,
  dimension: rotomNoteCaptures.dimension,
  createdAt: rotomNoteCaptures.createdAt,
};

@Injectable()
export class NoteCapturesRepository implements INoteCapturesRepository {
  constructor(
    @Inject(DRIZZLE) private db: MySql2Database<Record<string, never>>,
  ) {}

  findByUser(uuid: string): Promise<NoteCaptureRow[]> {
    return this.db
      .select(COLUMNS)
      .from(rotomNoteCaptures)
      .where(eq(rotomNoteCaptures.uuid, uuid))
      .orderBy(desc(rotomNoteCaptures.createdAt), desc(rotomNoteCaptures.id));
  }

  async findOwned(id: number, uuid: string): Promise<NoteCaptureRow | null> {
    const rows = await this.db
      .select(COLUMNS)
      .from(rotomNoteCaptures)
      .where(
        and(eq(rotomNoteCaptures.id, id), eq(rotomNoteCaptures.uuid, uuid)),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async create(data: NewNoteCapture): Promise<{ insertId: number }> {
    const result = await this.db.insert(rotomNoteCaptures).values(data);
    return { insertId: Number(result[0].insertId) };
  }

  async delete(id: number, uuid: string): Promise<number> {
    const result = await this.db
      .delete(rotomNoteCaptures)
      .where(
        and(eq(rotomNoteCaptures.id, id), eq(rotomNoteCaptures.uuid, uuid)),
      );
    return result[0].affectedRows;
  }
}
