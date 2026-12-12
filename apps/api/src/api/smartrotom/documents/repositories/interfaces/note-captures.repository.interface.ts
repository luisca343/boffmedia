import { NoteCaptureSource } from '@/_db/schema/SmartRotomDocuments';

export interface NoteCaptureRow {
  id: number;
  text: string;
  source: NoteCaptureSource;
  x: number | null;
  y: number | null;
  z: number | null;
  dimension: string | null;
  createdAt: Date;
}

export interface NewNoteCapture {
  uuid: string;
  text: string;
  source: NoteCaptureSource;
  x: number | null;
  y: number | null;
  z: number | null;
  dimension: string | null;
}

/** Every method is scoped to the owner uuid in SQL: a capture is never shared. */
export interface INoteCapturesRepository {
  /** Newest first. */
  findByUser(uuid: string): Promise<NoteCaptureRow[]>;
  findOwned(id: number, uuid: string): Promise<NoteCaptureRow | null>;
  create(data: NewNoteCapture): Promise<{ insertId: number }>;
  /** Returns the number of rows deleted. */
  delete(id: number, uuid: string): Promise<number>;
}
