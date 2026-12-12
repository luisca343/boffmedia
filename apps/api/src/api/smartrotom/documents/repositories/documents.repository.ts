import { Injectable, Inject } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import {
  eq,
  and,
  or,
  desc,
  isNull,
  isNotNull,
  inArray,
  sql,
} from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  rotomDocuments,
  rotomUserDocuments,
  RotomDocument,
  RotomUserDocument,
  NewsSection,
} from '@/_db/schema/SmartRotomDocuments';
import { IDocumentsRepository } from './interfaces/documents.repository.interface';
import { escapeLike } from '../services/note-search';

export interface DocumentDetails {
  id: number;
  title: string;
  content: string;
  type: number;
  public: boolean;
  pinned: boolean;
  folderId: number | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewsDetails {
  id: number;
  title: string;
  subtitle: string;
  category: NewsSection;
  subcategory: string;
  published: boolean;
  featured: boolean;
  content: string;
  buttonText: string;
  imageUrl: string;
  createdAt: Date;
  updatedAt: Date;
  author: string | null;
  authorRole: string | null;
  issue: number | null;
  claps: number;
  coverFigure: string | null;
  coverLabel: string | null;
  bigWords: number | null;
  exclusive: boolean;
  aside: string | null;
  eventAt: Date | null;
  eventFacts: string | null;
}

export interface NotePreview {
  id: number;
  title: string;
  /** First 1200 characters of the HTML body; the facade turns it into `snippet`. */
  contentHead: string;
  type: number;
  public: boolean;
  pinned: boolean;
  folderId: number | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Full body of a live held note, for the link index and body search. */
export interface NoteBodyRow {
  id: number;
  title: string;
  content: string;
}

export const NOTE_SEARCH_LIMIT = 30;

export interface DocumentShare {
  documentId: number;
  uuid: string;
}

interface DocumentMutation {
  title?: string;
  content?: string;
  type?: number;
  public?: boolean;
  pinned?: boolean;
  folderId?: number | null;
}

const NOTE_PREVIEW_COLUMNS = {
  id: rotomDocuments.id,
  title: rotomDocuments.title,
  contentHead: sql<string>`LEFT(${rotomDocuments.content}, 1200)`.as(
    'contentHead',
  ),
  type: rotomDocuments.type,
  public: rotomDocuments.public,
  pinned: rotomDocuments.pinned,
  folderId: rotomDocuments.folderId,
  deletedAt: rotomDocuments.deletedAt,
  createdAt: rotomDocuments.createdAt,
  updatedAt: rotomDocuments.updatedAt,
};

@Injectable()
export class DocumentsRepository implements IDocumentsRepository {
  constructor(
    @Inject(DRIZZLE) private db: MySql2Database<Record<string, never>>,
  ) {}

  // ==================== DOCUMENT OPERATIONS ====================
  async findDocumentById(id: number): Promise<RotomDocument | null> {
    const result = await this.db
      .select()
      .from(rotomDocuments)
      .where(eq(rotomDocuments.id, id))
      .limit(1);
    return result[0] || null;
  }

  async findUserDocuments(uuid: string): Promise<NotePreview[]> {
    return this.db
      .select(NOTE_PREVIEW_COLUMNS)
      .from(rotomDocuments)
      .innerJoin(
        rotomUserDocuments,
        eq(rotomDocuments.id, rotomUserDocuments.documentId),
      )
      .where(
        and(
          eq(rotomUserDocuments.uuid, uuid),
          isNull(rotomDocuments.deletedAt),
        ),
      )
      .orderBy(desc(rotomDocuments.updatedAt));
  }

  /** Live notes the caller holds, with their full body (link index source). */
  async findLinkSources(uuid: string): Promise<NoteBodyRow[]> {
    return this.db
      .select({
        id: rotomDocuments.id,
        title: rotomDocuments.title,
        content: rotomDocuments.content,
      })
      .from(rotomDocuments)
      .innerJoin(
        rotomUserDocuments,
        eq(rotomDocuments.id, rotomUserDocuments.documentId),
      )
      .where(
        and(
          eq(rotomUserDocuments.uuid, uuid),
          isNull(rotomDocuments.deletedAt),
        ),
      )
      .orderBy(desc(rotomDocuments.updatedAt));
  }

  /** Title-or-body LIKE over the caller's live held notes, newest first. */
  async searchNotes(uuid: string, q: string): Promise<NoteBodyRow[]> {
    const pattern = `%${escapeLike(q)}%`;
    return this.db
      .select({
        id: rotomDocuments.id,
        title: rotomDocuments.title,
        content: rotomDocuments.content,
      })
      .from(rotomDocuments)
      .innerJoin(
        rotomUserDocuments,
        eq(rotomDocuments.id, rotomUserDocuments.documentId),
      )
      .where(
        and(
          eq(rotomUserDocuments.uuid, uuid),
          isNull(rotomDocuments.deletedAt),
          or(
            sql`${rotomDocuments.title} LIKE ${pattern}`,
            sql`${rotomDocuments.content} LIKE ${pattern}`,
          ),
        ),
      )
      .orderBy(desc(rotomDocuments.updatedAt))
      .limit(NOTE_SEARCH_LIMIT);
  }

  async findTrashedDocuments(uuid: string): Promise<NotePreview[]> {
    return this.db
      .select(NOTE_PREVIEW_COLUMNS)
      .from(rotomDocuments)
      .innerJoin(
        rotomUserDocuments,
        eq(rotomDocuments.id, rotomUserDocuments.documentId),
      )
      .where(
        and(
          eq(rotomUserDocuments.uuid, uuid),
          isNotNull(rotomDocuments.deletedAt),
        ),
      )
      .orderBy(desc(rotomDocuments.updatedAt));
  }

  async createDocument(documentData: {
    title: string;
    content: string;
    type: number;
    public?: boolean;
  }): Promise<{ insertId: number }> {
    const result = await this.db.insert(rotomDocuments).values({
      ...documentData,
      public: documentData.public || 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);
    return { insertId: result[0].insertId };
  }

  async updateDocument(
    id: number,
    documentData: DocumentMutation,
  ): Promise<void> {
    await this.db
      .update(rotomDocuments)
      .set({
        ...documentData,
        updatedAt: new Date(),
      } as Partial<RotomDocument>)
      .where(eq(rotomDocuments.id, id));
  }

  async softDeleteDocument(id: number): Promise<void> {
    await this.db
      .update(rotomDocuments)
      .set({ deletedAt: new Date() } as Partial<RotomDocument>)
      .where(eq(rotomDocuments.id, id));
  }

  async restoreDocument(id: number): Promise<void> {
    await this.db
      .update(rotomDocuments)
      .set({ deletedAt: null } as Partial<RotomDocument>)
      .where(eq(rotomDocuments.id, id));
  }

  async deleteDocument(id: number): Promise<void> {
    await this.db.delete(rotomDocuments).where(eq(rotomDocuments.id, id));
  }

  // ==================== DOCUMENT-USER ASSOCIATION OPERATIONS ====================
  async findDocumentUserAssociation(
    documentId: number,
    uuid: string,
  ): Promise<RotomUserDocument | null> {
    const result = await this.db
      .select()
      .from(rotomUserDocuments)
      .where(
        and(
          eq(rotomUserDocuments.documentId, documentId),
          eq(rotomUserDocuments.uuid, uuid),
        ),
      )
      .limit(1);
    return result[0] || null;
  }

  async findDocumentShares(documentId: number): Promise<DocumentShare[]> {
    return this.db
      .select({
        documentId: rotomUserDocuments.documentId,
        uuid: rotomUserDocuments.uuid,
      })
      .from(rotomUserDocuments)
      .where(eq(rotomUserDocuments.documentId, documentId));
  }

  async findSharesByDocumentIds(ids: number[]): Promise<DocumentShare[]> {
    if (ids.length === 0) return [];
    return this.db
      .select({
        documentId: rotomUserDocuments.documentId,
        uuid: rotomUserDocuments.uuid,
      })
      .from(rotomUserDocuments)
      .where(inArray(rotomUserDocuments.documentId, ids));
  }

  async addDocumentToUser(
    documentId: number,
    uuid: string,
  ): Promise<{ insertId: number }> {
    const result = await this.db.insert(rotomUserDocuments).values({
      documentId,
      uuid,
    } as RotomUserDocument);
    return { insertId: result[0].insertId };
  }

  async removeDocumentFromUser(
    documentId: number,
    uuid: string,
  ): Promise<void> {
    await this.db
      .delete(rotomUserDocuments)
      .where(
        and(
          eq(rotomUserDocuments.documentId, documentId),
          eq(rotomUserDocuments.uuid, uuid),
        ),
      );
  }
}
