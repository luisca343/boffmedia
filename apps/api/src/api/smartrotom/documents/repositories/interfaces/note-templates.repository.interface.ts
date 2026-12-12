export interface NoteTemplateRow {
  id: number;
  name: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Every method is scoped to the owner uuid in SQL: a template is never shared. */
export interface INoteTemplatesRepository {
  findByUser(uuid: string): Promise<NoteTemplateRow[]>;
  findOwned(id: number, uuid: string): Promise<NoteTemplateRow | null>;
  create(data: {
    uuid: string;
    name: string;
    content: string;
  }): Promise<{ insertId: number }>;
  /** Returns the number of rows matched. */
  rename(id: number, uuid: string, name: string): Promise<number>;
  /** Returns the number of rows deleted. */
  delete(id: number, uuid: string): Promise<number>;
}
