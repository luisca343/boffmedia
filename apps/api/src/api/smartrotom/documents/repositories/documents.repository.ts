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
  like,
  ne,
  asc,
  sql,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  rotomDocuments,
  rotomUserDocuments,
  rotomNoteVersions,
  RotomDocument,
  RotomUserDocument,
  NewsSection,
  NoteHolderRole,
} from '@/_db/schema/SmartRotomDocuments';
import { rotomUsers } from '@/_db/schema/SmartRotom';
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
  /** The caller's own role on the note. */
  role: NoteHolderRole;
  /** The holder whose row says 'owner'; null for a legacy multi-holder note nobody owns. */
  ownerUuid: string | null;
  ownerName: string | null;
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
export const PLAYER_SEARCH_LIMIT = 10;

/** One person with access to a note. */
export interface NoteHolderRow {
  uuid: string;
  name: string;
  role: NoteHolderRole;
}

export interface PlayerRow {
  uuid: string;
  name: string;
}

/** What the public viewer route returns. */
export interface PublicNoteRow {
  title: string;
  content: string;
  updatedAt: Date;
  ownerName: string | null;
}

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

// The owner's access row and the owner's player row, joined next to the
// caller's own row so a list shows who owns each shared note with no
// per-note round-trip.
const ownerLink = alias(rotomUserDocuments, 'owner_link');
const ownerUser = alias(rotomUsers, 'owner_user');

const NOTE_PREVIEW_COLUMNS = {
  id: rotomDocuments.id,
  role: rotomUserDocuments.role,
  ownerUuid: ownerLink.uuid,
  ownerName: ownerUser.username,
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
      .leftJoin(
        ownerLink,
        and(
          eq(ownerLink.documentId, rotomDocuments.id),
          eq(ownerLink.role, 'owner'),
        ),
      )
      .leftJoin(ownerUser, eq(ownerUser.uuid, ownerLink.uuid))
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

  /** The trash is the owner's: restore and purge are owner-only. */
  async findTrashedDocuments(uuid: string): Promise<NotePreview[]> {
    return this.db
      .select(NOTE_PREVIEW_COLUMNS)
      .from(rotomDocuments)
      .innerJoin(
        rotomUserDocuments,
        eq(rotomDocuments.id, rotomUserDocuments.documentId),
      )
      .leftJoin(
        ownerLink,
        and(
          eq(ownerLink.documentId, rotomDocuments.id),
          eq(ownerLink.role, 'owner'),
        ),
      )
      .leftJoin(ownerUser, eq(ownerUser.uuid, ownerLink.uuid))
      .where(
        and(
          eq(rotomUserDocuments.uuid, uuid),
          eq(rotomUserDocuments.role, 'owner'),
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

  /**
   * Applies the mutation. A title/content change bumps `revision` in the same
   * statement; with `expectedRevision` the UPDATE only matches the row while
   * that revision is still current, so two racing saves cannot both win.
   * Returns false when the guard matched nothing (a stale copy).
   */
  async updateDocument(
    id: number,
    documentData: DocumentMutation,
    options: { bumpRevision?: boolean; expectedRevision?: number } = {},
  ): Promise<boolean> {
    const values: Record<string, unknown> = {
      ...documentData,
      updatedAt: new Date(),
    };
    if (options.bumpRevision) {
      values.revision = sql`${rotomDocuments.revision} + 1`;
    }
    const where =
      options.expectedRevision === undefined
        ? eq(rotomDocuments.id, id)
        : and(
            eq(rotomDocuments.id, id),
            eq(rotomDocuments.revision, options.expectedRevision),
          );
    const result = await this.db
      .update(rotomDocuments)
      .set(values as Partial<RotomDocument>)
      .where(where);
    return result[0].affectedRows > 0;
  }

  /**
   * When the newest AUTOMATIC version (label IS NULL) of a note was written, or
   * null when it has none. Named versions never move the automatic clock.
   */
  async findLatestAutoVersion(
    documentId: number,
  ): Promise<{ createdAt: Date } | null> {
    const rows = await this.db
      .select({ createdAt: rotomNoteVersions.createdAt })
      .from(rotomNoteVersions)
      .where(
        and(
          eq(rotomNoteVersions.documentId, documentId),
          isNull(rotomNoteVersions.label),
        ),
      )
      .orderBy(desc(rotomNoteVersions.createdAt))
      .limit(1);
    return rows[0] ?? null;
  }

  /** Writes one version row. A null label marks it automatic. */
  async insertVersion(data: {
    documentId: number;
    label: string | null;
    content: string;
    authorUuid: string | null;
    words: number;
  }): Promise<void> {
    await this.db.insert(rotomNoteVersions).values({
      ...data,
      createdAt: new Date(),
    });
  }

  /** Sets or clears the public link token (and keeps the legacy flag in step). */
  async setPublicToken(id: number, token: string | null): Promise<void> {
    await this.db
      .update(rotomDocuments)
      // updated_at is ON UPDATE CURRENT_TIMESTAMP: pin it, a link toggle is not an edit.
      .set({
        publicToken: token,
        public: token !== null,
        updatedAt: sql`${rotomDocuments.updatedAt}`,
      })
      .where(eq(rotomDocuments.id, id));
  }

  async findLiveDocumentByPublicToken(
    token: string,
  ): Promise<PublicNoteRow | null> {
    const rows = await this.db
      .select({
        title: rotomDocuments.title,
        content: rotomDocuments.content,
        updatedAt: rotomDocuments.updatedAt,
        ownerName: ownerUser.username,
      })
      .from(rotomDocuments)
      .leftJoin(
        ownerLink,
        and(
          eq(ownerLink.documentId, rotomDocuments.id),
          eq(ownerLink.role, 'owner'),
        ),
      )
      .leftJoin(ownerUser, eq(ownerUser.uuid, ownerLink.uuid))
      .where(
        and(
          eq(rotomDocuments.publicToken, token),
          isNull(rotomDocuments.deletedAt),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  // ==================== EDIT TURN ====================
  /**
   * Takes (or renews) the turn for `uuid` in one conditional UPDATE: it only
   * matches while the turn is free, lapsed, or already this player's, so two
   * simultaneous takers cannot both succeed. True = `uuid` holds the turn.
   */
  async takeTurn(
    id: number,
    uuid: string,
    now: Date,
    expiresAt: Date,
  ): Promise<boolean> {
    const result = await this.db
      .update(rotomDocuments)
      // Pinned: a turn change is not an edit, so it must not move the note's recency.
      .set({
        turnUuid: uuid,
        turnExpiresAt: expiresAt,
        updatedAt: sql`${rotomDocuments.updatedAt}`,
      })
      .where(
        and(
          eq(rotomDocuments.id, id),
          or(
            isNull(rotomDocuments.turnUuid),
            eq(rotomDocuments.turnUuid, uuid),
            isNull(rotomDocuments.turnExpiresAt),
            sql`${rotomDocuments.turnExpiresAt} <= ${now}`,
          ),
        ),
      );
    return result[0].affectedRows > 0;
  }

  /** Frees the turn, only if `uuid` still holds it. */
  async releaseTurn(id: number, uuid: string): Promise<boolean> {
    const result = await this.db
      .update(rotomDocuments)
      .set({
        turnUuid: null,
        turnExpiresAt: null,
        updatedAt: sql`${rotomDocuments.updatedAt}`,
      })
      .where(and(eq(rotomDocuments.id, id), eq(rotomDocuments.turnUuid, uuid)));
    return result[0].affectedRows > 0;
  }

  async findPlayerName(uuid: string): Promise<string | null> {
    const rows = await this.db
      .select({ name: rotomUsers.username })
      .from(rotomUsers)
      .where(eq(rotomUsers.uuid, uuid))
      .limit(1);
    return rows[0]?.name ?? null;
  }

  // ==================== PLAYER LOOKUP (S5) ====================
  /** Name prefix over rotom_users, max 10, never the caller. */
  async searchPlayers(q: string, excludeUuid: string): Promise<PlayerRow[]> {
    return this.db
      .select({ uuid: rotomUsers.uuid, name: rotomUsers.username })
      .from(rotomUsers)
      .where(
        and(
          ne(rotomUsers.uuid, excludeUuid),
          like(rotomUsers.username, `${escapeLike(q)}%`),
        ),
      )
      .orderBy(asc(rotomUsers.username))
      .limit(PLAYER_SEARCH_LIMIT);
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

  /** Everyone with access, owner first, then by name. */
  async findHolders(documentId: number): Promise<NoteHolderRow[]> {
    const rows = await this.db
      .select({
        uuid: rotomUserDocuments.uuid,
        name: rotomUsers.username,
        role: rotomUserDocuments.role,
      })
      .from(rotomUserDocuments)
      .innerJoin(rotomUsers, eq(rotomUsers.uuid, rotomUserDocuments.uuid))
      .where(eq(rotomUserDocuments.documentId, documentId))
      .orderBy(asc(rotomUsers.username));
    return rows.sort(
      (a, b) => Number(b.role === 'owner') - Number(a.role === 'owner'),
    );
  }

  async addDocumentToUser(
    documentId: number,
    uuid: string,
    role: NoteHolderRole = 'editor',
  ): Promise<{ insertId: number }> {
    const result = await this.db.insert(rotomUserDocuments).values({
      documentId,
      uuid,
      role,
    } as RotomUserDocument);
    return { insertId: result[0].insertId };
  }

  async setHolderRole(
    documentId: number,
    uuid: string,
    role: NoteHolderRole,
  ): Promise<void> {
    await this.db
      .update(rotomUserDocuments)
      .set({ role })
      .where(
        and(
          eq(rotomUserDocuments.documentId, documentId),
          eq(rotomUserDocuments.uuid, uuid),
        ),
      );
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
