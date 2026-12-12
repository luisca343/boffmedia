import {
  RotomDocument,
  RotomUserDocument,
  NoteHolderRole,
} from '@/_db/schema/SmartRotomDocuments';
import {
  DocumentShare,
  NotePreview,
  NoteBodyRow,
  NoteHolderRow,
  PlayerRow,
  PublicNoteRow,
} from '../documents.repository';

export interface DocumentMutation {
  title?: string;
  content?: string;
  type?: number;
  public?: boolean;
  pinned?: boolean;
  folderId?: number | null;
}

export interface IDocumentsRepository {
  findDocumentById(id: number): Promise<RotomDocument | null>;
  findUserDocuments(uuid: string): Promise<NotePreview[]>;
  findTrashedDocuments(uuid: string): Promise<NotePreview[]>;
  findLinkSources(uuid: string): Promise<NoteBodyRow[]>;
  searchNotes(uuid: string, q: string): Promise<NoteBodyRow[]>;
  createDocument(documentData: {
    title: string;
    content: string;
    type: number;
    public?: boolean;
  }): Promise<{ insertId: number }>;
  updateDocument(
    id: number,
    documentData: DocumentMutation,
    options?: { bumpRevision?: boolean; expectedRevision?: number },
  ): Promise<boolean>;
  findLatestAutoVersion(
    documentId: number,
  ): Promise<{ createdAt: Date } | null>;
  insertVersion(data: {
    documentId: number;
    label: string | null;
    content: string;
    authorUuid: string | null;
    words: number;
  }): Promise<void>;
  setPublicToken(id: number, token: string | null): Promise<void>;
  findLiveDocumentByPublicToken(token: string): Promise<PublicNoteRow | null>;
  takeTurn(
    id: number,
    uuid: string,
    now: Date,
    expiresAt: Date,
  ): Promise<boolean>;
  releaseTurn(id: number, uuid: string): Promise<boolean>;
  findPlayerName(uuid: string): Promise<string | null>;
  searchPlayers(q: string, excludeUuid: string): Promise<PlayerRow[]>;
  softDeleteDocument(id: number): Promise<void>;
  restoreDocument(id: number): Promise<void>;
  deleteDocument(id: number): Promise<void>;

  findDocumentUserAssociation(
    documentId: number,
    uuid: string,
  ): Promise<RotomUserDocument | null>;
  findDocumentShares(documentId: number): Promise<DocumentShare[]>;
  findSharesByDocumentIds(ids: number[]): Promise<DocumentShare[]>;
  findHolders(documentId: number): Promise<NoteHolderRow[]>;
  addDocumentToUser(
    documentId: number,
    uuid: string,
    role?: NoteHolderRole,
  ): Promise<{ insertId: number }>;
  setHolderRole(
    documentId: number,
    uuid: string,
    role: NoteHolderRole,
  ): Promise<void>;
  removeDocumentFromUser(documentId: number, uuid: string): Promise<void>;
}
