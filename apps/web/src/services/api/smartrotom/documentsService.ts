import { rotomGET, rotomPOST, rotomPUT, rotomDELETE, rotomAuthedGET, rotomAuthedPOST, rotomAuthedPUT, rotomAuthedPATCH, rotomAuthedDELETE, apiAuthedPOST, apiAuthedPUT, apiAuthedDELETE } from '@/services/boffAPI';
import type {
  CreateDocumentDto,
  CreateNewsDto,
  UpdateNewsDto,
  NewsStatusDto,
  NewsComment,
  CreateNewsCommentDto,
  NewsletterSubscribeDto,
  EditorialBoardMember,
  NewsIssue,
  ClapResponse,
  Document,
  NotePreview,
  NoteLinkIndexEntry,
  NoteSearchHit,
  CreateNoteResponse,
  SaveDocumentResponse,
  News,
  NewsResponse,
  SuccessResponse,
  NoteFolder,
  NoteTag,
  NoteVersion,
  NoteHolder,
  NotePlayer,
  NotePublicLink,
  NoteTurnState,
  NoteTurnReleased,
  NoteTurnRequested,
  PublicNote,
  UpdateFolderDto,
  UpdateTagDto,
  CreateVersionDto,
  NoteTemplate,
  CreateNoteTemplateDto,
  RenameNoteTemplateDto,
  NoteCapture,
  CreateNoteCaptureDto,
  AppendNoteCaptureDto,
  ConvertNoteCaptureResponse,
  AppendNoteCaptureResponse,
} from '@boffmedia/shared';

// Local request shapes for the three payloads whose owner uuid moved out of the
// body and into the session. `@boffmedia/shared` is generated from the running
// API, so its copies still carry `uuid` until `pnpm generate:shared` is re-run
// against a rebuilt API — sending that field now fails the global
// ValidationPipe (`forbidNonWhitelisted`), which is exactly the point.
export type CreateFolderDto = {
  name: string;
  color?: string;
  parentId?: number | null;
};
export type CreateTagDto = { label: string; color?: string };

// `pinned` is a real boolean now (the column was `int` 0/1). There is no `public`
// here on purpose: a note is made public through its link (`enablePublicLink`),
// never by flipping a flag on the integer id.
// `baseRevision` is the revision the text was loaded from; a stale one answers 409.
export type UpdateDocumentDto = {
  title?: string;
  content?: string;
  type?: number;
  pinned?: boolean;
  folderId?: number | null;
  baseRevision?: number;
};

export type NoteRole = "editor" | "viewer";

export class DocumentsService {
  // ==================== DOCUMENT OPERATIONS ====================
  
  /**
   * Get a document by ID
   */
  static getDocument(id: number) {
    return rotomAuthedGET<Document>(`/documents/document/${id}`);
  }
  
  /**
   * Create a new document
   */
  static createDocument(data: CreateDocumentDto) {
    return rotomAuthedPOST<Document>('/documents/document', data);
  }
  
  /**
   * Update an existing document
   */
  static updateDocument(id: number, data: UpdateDocumentDto) {
    return rotomAuthedPUT<Document>(`/documents/document/${id}`, data);
  }
  
  /**
   * Delete a document
   */
  static deleteDocument(id: number) {
    return rotomAuthedDELETE<SuccessResponse>(`/documents/document/${id}`);
  }

  // ==================== NOTE OPERATIONS ====================
  
  /**
   * Get all notes for a user
   */
  /** The caller's notes. The owner is taken from the session, not the URL. */
  static getUserNotes() {
    return rotomAuthedGET<NotePreview[]>('/documents/notes');
  }
  
  /** One request for the whole library's wikilinks: per live note, its link titles and snippet. */
  static getLinkIndex() {
    return rotomAuthedGET<NoteLinkIndexEntry[]>('/documents/index');
  }

  /** Body + title search over the caller's live notes. `q` is 2..64 characters. */
  static searchNotes(q: string) {
    return rotomAuthedGET<NoteSearchHit[]>(`/documents/search?q=${encodeURIComponent(q)}`);
  }

  /**
   * Create a new note
   */
  static createNote(data: CreateDocumentDto) {
    return rotomAuthedPOST<CreateNoteResponse>('/documents/create', data);
  }
  
  /**
   * Save a note
   */
  static saveNote(id: number, data: CreateDocumentDto) {
    return rotomAuthedPOST<SaveDocumentResponse>(`/documents/save/${id}`, data);
  }
  
  // ==================== TEMPLATES ====================

  /** The caller's own templates, newest first. Each carries its sanitised content. */
  static getTemplates() {
    return rotomAuthedGET<NoteTemplate[]>('/documents/templates');
  }

  /** Save a held note as a template. The server copies the note's content. */
  static createTemplate(data: CreateNoteTemplateDto) {
    return rotomAuthedPOST<NoteTemplate>('/documents/templates', data);
  }

  static renameTemplate(id: number, data: RenameNoteTemplateDto) {
    return rotomAuthedPUT<NoteTemplate>(`/documents/templates/${id}`, data);
  }

  static deleteTemplate(id: number) {
    return rotomAuthedDELETE<SuccessResponse>(`/documents/templates/${id}`);
  }

  // ==================== CAPTURES (BANDEJA) ====================

  /** The caller's unsorted captures, newest first. */
  static getCaptures() {
    return rotomAuthedGET<NoteCapture[]>('/documents/captures');
  }

  static createCapture(data: CreateNoteCaptureDto) {
    return rotomAuthedPOST<NoteCapture>('/documents/captures', data);
  }

  static deleteCapture(id: number) {
    return rotomAuthedDELETE<SuccessResponse>(`/documents/captures/${id}`);
  }

  /** Builds a note from the capture (the server deletes the capture); answers the new note's id. */
  static convertCapture(id: number) {
    return rotomAuthedPOST<ConvertNoteCaptureResponse>(`/documents/captures/${id}/convert`, {});
  }

  /** Appends the capture to an editable note (the server deletes the capture). 409 = the note moved. */
  static appendCapture(id: number, data: AppendNoteCaptureDto) {
    return rotomAuthedPOST<AppendNoteCaptureResponse>(`/documents/captures/${id}/append`, data);
  }

  // ==================== SHARING ====================

  /** Everyone who holds the note, owner first. Any holder may read it. */
  static getHolders(documentId: number) {
    return rotomAuthedGET<NoteHolder[]>(`/documents/document/${documentId}/holders`);
  }

  /** Players by name prefix (2..32 characters), never the caller. */
  static searchPlayers(q: string) {
    return rotomAuthedGET<NotePlayer[]>(`/documents/players?q=${encodeURIComponent(q)}`);
  }

  /** Share a note the caller owns (an existing holder gets the new role). */
  static addHolder(documentId: number, uuid: string, role: NoteRole) {
    return rotomAuthedPOST<SuccessResponse>('/documents/note/user', { documentId, uuid, role });
  }

  /** Change a holder's role. Owner only. */
  static setHolderRole(documentId: number, uuid: string, role: NoteRole) {
    return rotomAuthedPATCH<SuccessResponse>('/documents/note/user', { documentId, uuid, role });
  }

  /** Revoke someone's access. Owner only. */
  static removeHolder(documentId: number, uuid: string) {
    return rotomAuthedDELETE<SuccessResponse>('/documents/note/user', { documentId, uuid });
  }

  /** A sharee drops a note shared with them ("Dejar de ver esta nota"). */
  static leaveNote(documentId: number) {
    return rotomAuthedDELETE<SuccessResponse>(`/documents/note/user/me?documentId=${documentId}`);
  }

  /** Create (or return) the unguessable public link. Owner only. */
  static enablePublicLink(documentId: number) {
    return rotomAuthedPOST<NotePublicLink>(`/documents/document/${documentId}/public-link`, {});
  }

  /** Kill the public link at once. Owner only. */
  static disablePublicLink(documentId: number) {
    return rotomAuthedDELETE<SuccessResponse>(`/documents/document/${documentId}/public-link`);
  }

  /** The signed-out read behind the public link. */
  static getPublicNote(token: string) {
    return rotomGET<PublicNote>(`/documents/public/${encodeURIComponent(token)}`);
  }

  // ==================== TURN (one editor at a time) ====================

  static takeTurn(documentId: number) {
    return rotomAuthedPOST<NoteTurnState>(`/documents/document/${documentId}/turn`, {});
  }

  static heartbeatTurn(documentId: number) {
    return rotomAuthedPOST<NoteTurnState>(`/documents/document/${documentId}/turn/heartbeat`, {});
  }

  static releaseTurn(documentId: number) {
    return rotomAuthedDELETE<NoteTurnReleased>(`/documents/document/${documentId}/turn`);
  }

  /** Rings the holder's bell. `requested:false` = free, lapsed, your own, or asked in the last 20 s. */
  static requestTurn(documentId: number) {
    return rotomAuthedPOST<NoteTurnRequested>(`/documents/document/${documentId}/turn/request`, {});
  }

  // ==================== TRASH OPERATIONS ====================

  /** Soft-deleted notes for a user */
  static getTrash() {
    return rotomAuthedGET<NotePreview[]>('/documents/trash');
  }

  /** Days the server keeps a trashed note (0 = never purged). */
  static getTrashRetention() {
    return rotomAuthedGET<{ days: number }>('/documents/trash/retention');
  }

  /** Restore a soft-deleted note */
  static restoreDocument(id: number) {
    return rotomAuthedPOST<Document>(`/documents/document/${id}/restore`, {});
  }

  /** Permanently delete a note */
  static purgeDocument(id: number) {
    return rotomAuthedDELETE<SuccessResponse>(`/documents/document/${id}/purge`);
  }

  // ==================== FOLDER OPERATIONS ====================

  static getFolders() {
    return rotomAuthedGET<NoteFolder[]>('/documents/folders');
  }

  static createFolder(data: CreateFolderDto) {
    return rotomAuthedPOST<NoteFolder>('/documents/folders', data);
  }

  static updateFolder(id: number, data: UpdateFolderDto) {
    return rotomAuthedPUT<NoteFolder>(`/documents/folders/${id}`, data);
  }

  static deleteFolder(id: number) {
    return rotomAuthedDELETE<SuccessResponse>(`/documents/folders/${id}`);
  }

  // ==================== TAG OPERATIONS ====================

  static getTags() {
    return rotomAuthedGET<NoteTag[]>('/documents/tags');
  }

  static createTag(data: CreateTagDto) {
    return rotomAuthedPOST<NoteTag>('/documents/tags', data);
  }

  static updateTag(id: number, data: UpdateTagDto) {
    return rotomAuthedPUT<SuccessResponse>(`/documents/tags/${id}`, data);
  }

  static deleteTag(id: number) {
    return rotomAuthedDELETE<SuccessResponse>(`/documents/tags/${id}`);
  }

  /** Toggle a tag on a note (adds if absent, removes if present) */
  static toggleNoteTag(documentId: number, tagId: number) {
    return rotomAuthedPOST<{ success: boolean; applied: boolean }>(
      `/documents/document/${documentId}/tag/${tagId}`,
      {},
    );
  }

  // ==================== VERSION OPERATIONS ====================

  static getVersions(documentId: number) {
    return rotomAuthedGET<NoteVersion[]>(`/documents/document/${documentId}/versions`);
  }

  /** Snapshot the current note content as a version */
  static snapshotVersion(documentId: number, data: CreateVersionDto) {
    return rotomAuthedPOST<NoteVersion>(
      `/documents/document/${documentId}/versions`,
      data,
    );
  }

  /** Restore a note to a previous version */
  static restoreVersion(versionId: number) {
    return rotomAuthedPOST<Document>(`/documents/versions/${versionId}/restore`, {});
  }

  // ==================== NEWS OPERATIONS ====================
  
  /**
   * Get all news articles
   */
  static getAllNews() {
    return rotomGET<NewsResponse>('/documents/news');
  }
  
  /**
   * Get published news articles only
   */
  static getPublishedNews() {
    return rotomGET<NewsResponse>('/documents/news?published=true');
  }
  
  /**
   * Get the featured news article
   */
  static getFeaturedNews() {
    return rotomGET<News | null>('/documents/news/featured');
  }
  
  /**
   * Get a specific news article by ID
   */
  static getNewsById(newsId: number) {
    return rotomGET<News>(`/documents/news/${newsId}`);
  }
  
  /**
   * Create a new news article (requires auth token)
   */
  static createNews(data: CreateNewsDto, token: string) {
    return apiAuthedPOST<News>('/smartrotom/documents/news', data, token);
  }
  
  /**
   * Update an existing news article (requires auth token)
   */
  static updateNews(newsId: number, data: UpdateNewsDto, token: string) {
    return apiAuthedPUT<News>(`/smartrotom/documents/news/${newsId}`, data, token);
  }
  
  /**
   * Delete a news article (requires auth token)
   */
  static deleteNews(newsId: number, token: string) {
    return apiAuthedDELETE<SuccessResponse>(`/smartrotom/documents/news/${newsId}`, token);
  }
  
  /**
   * Update news article status
   */
  static updateNewsStatus(data: NewsStatusDto) {
    return rotomAuthedPOST<SuccessResponse>('/documents/newsstatus', data);
  }

  // ==================== FURRET TODAY EDITORIAL ====================
  // Reader comments, claps, the derived masthead and the derived back-issue
  // archive. Added in migration 0025 for the Furret Today magazine redesign.

  /** Reader comments ("viñetas") on an article, newest first */
  static getNewsComments(newsId: number) {
    return rotomGET<NewsComment[]>(`/documents/news/${newsId}/comments`);
  }

  /** Post a reader comment */
  static createNewsComment(newsId: number, data: CreateNewsCommentDto) {
    return rotomPOST<NewsComment>(`/documents/news/${newsId}/comments`, data);
  }

  /** Delete a reader comment */
  static deleteNewsComment(commentId: number) {
    return rotomAuthedDELETE<SuccessResponse>(`/documents/news/comments/${commentId}`);
  }

  /** Applaud an article — increments its clap counter */
  static clapNews(newsId: number) {
    return rotomPOST<ClapResponse>(`/documents/news/${newsId}/clap`, {});
  }

  /**
   * The editorial board — DERIVED by grouping published news on
   * (author, authorRole), not a table.
   */
  static getEditorialBoard() {
    return rotomGET<EditorialBoardMember[]>('/documents/news/board');
  }

  /** The back-issue archive — DERIVED by grouping published news on `issue`. */
  static getNewsIssues() {
    return rotomGET<NewsIssue[]>('/documents/news/issues');
  }

  /** Subscribe an email to the weekly newsletter */
  static subscribeNewsletter(data: NewsletterSubscribeDto) {
    return rotomPOST<SuccessResponse>('/documents/newsletter', data);
  }

  // ==================== CONVENIENCE METHODS ====================
  
  /**
   * Legacy method: Update active news (requires auth token)
   */
  static updateActiveNews(newsId: number, data: UpdateNewsDto, token: string) {
    return apiAuthedPUT<News>(`/smartrotom/documents/news/${newsId}`, data, token);
  }
}