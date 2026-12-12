import { Injectable, Inject } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, desc, eq } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { rotomNoteTemplates } from '@/_db/schema/SmartRotomDocuments';
import {
  INoteTemplatesRepository,
  NoteTemplateRow,
} from './interfaces/note-templates.repository.interface';

const COLUMNS = {
  id: rotomNoteTemplates.id,
  name: rotomNoteTemplates.name,
  content: rotomNoteTemplates.content,
  createdAt: rotomNoteTemplates.createdAt,
  updatedAt: rotomNoteTemplates.updatedAt,
};

@Injectable()
export class NoteTemplatesRepository implements INoteTemplatesRepository {
  constructor(
    @Inject(DRIZZLE) private db: MySql2Database<Record<string, never>>,
  ) {}

  findByUser(uuid: string): Promise<NoteTemplateRow[]> {
    return this.db
      .select(COLUMNS)
      .from(rotomNoteTemplates)
      .where(eq(rotomNoteTemplates.uuid, uuid))
      .orderBy(desc(rotomNoteTemplates.updatedAt), desc(rotomNoteTemplates.id));
  }

  async findOwned(id: number, uuid: string): Promise<NoteTemplateRow | null> {
    const rows = await this.db
      .select(COLUMNS)
      .from(rotomNoteTemplates)
      .where(
        and(eq(rotomNoteTemplates.id, id), eq(rotomNoteTemplates.uuid, uuid)),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async create(data: {
    uuid: string;
    name: string;
    content: string;
  }): Promise<{ insertId: number }> {
    const result = await this.db.insert(rotomNoteTemplates).values(data);
    return { insertId: Number(result[0].insertId) };
  }

  async rename(id: number, uuid: string, name: string): Promise<number> {
    const result = await this.db
      .update(rotomNoteTemplates)
      .set({ name })
      .where(
        and(eq(rotomNoteTemplates.id, id), eq(rotomNoteTemplates.uuid, uuid)),
      );
    return result[0].affectedRows;
  }

  async delete(id: number, uuid: string): Promise<number> {
    const result = await this.db
      .delete(rotomNoteTemplates)
      .where(
        and(eq(rotomNoteTemplates.id, id), eq(rotomNoteTemplates.uuid, uuid)),
      );
    return result[0].affectedRows;
  }
}
