import {
  BadRequestException,
  NotFoundException,
  HttpException,
  Injectable,
} from '@nestjs/common';
import {
  DocumentService,
  CreateDocumentRequest,
  UpdateDocumentRequest,
  DocumentView,
  MinRole,
} from './services/document.service';
import { NoteService } from './services/note.service';
import { NoteTurnService, TurnState } from './services/note-turn.service';
import { NoteTemplateService } from './services/note-template.service';
import { NoteTemplateRow } from './repositories/interfaces/note-templates.repository.interface';
import {
  CreateCaptureRequest,
  NoteCaptureService,
} from './services/note-capture.service';
import { NoteCaptureRow } from './repositories/interfaces/note-captures.repository.interface';
import { toSnippet } from './services/note-snippet';
import { extractWikiTitles } from './services/note-links';
import { toSearchWindow } from './services/note-search';
import { NoteLinkIndexEntry, NoteSearchHit } from './entities/document.entity';
import {
  NoteOrganizationService,
  CreateFolderRequest,
  CreateTagRequest,
} from './services/note-organization.service';
import {
  NewsService,
  CreateNewsRequest,
  UpdateNewsRequest,
  NewsResponse,
  NewsRuleError,
} from './services/news.service';
import {
  NewsCommentRow,
  EditorialBoardRow,
  NewsIssueRow,
} from './repositories/interfaces/news.repository.interface';
import { Logger } from 'nestjs-pino';
import { env } from '@/config/env';
import {
  DocumentDetails,
  NotePreview as NotePreviewRow,
  NewsDetails,
  NoteHolderRow,
  PlayerRow,
  PublicNoteRow,
} from '@api/smartrotom/documents/repositories/documents.repository';
import {
  FolderRow,
  TagRow,
  VersionRow,
} from './repositories/interfaces/note-organization.repository.interface';
import { NotePreview } from './entities/document.entity';

/**
 * Label of the safety copy written before a restore. A sentinel, not prose:
 * the client shows it in the player's language ("Antes de restaurar").
 */
export const BEFORE_RESTORE_LABEL = ':before-restore';

export interface CreateNoteWithUserRequest {
  title: string;
  content: string;
  type: number;
  uuid: string;
}

@Injectable()
export class DocumentsFacadeService {
  constructor(
    private readonly logger: Logger,

    private readonly documentService: DocumentService,
    private readonly noteService: NoteService,
    private readonly noteTurnService: NoteTurnService,
    private readonly noteOrganizationService: NoteOrganizationService,
    private readonly newsService: NewsService,
    private readonly noteTemplateService: NoteTemplateService,
    private readonly noteCaptureService: NoteCaptureService,
  ) {}

  // Merge folder/pin metadata from rotom_documents with tag links and shares
  // into the enriched NotePreview the client renders (sidebar + list) with no
  // per-note round-trips.
  //
  // `rotom_user_documents` is the ACCESS list, and the author's own row lives
  // in it too (createNoteWithUser writes it). `sharedWith` means "shared with
  // OTHERS", so the viewer's own row is dropped here — otherwise every note the
  // viewer owns looks shared with themselves.
  private async enrichNotes(
    rows: NotePreviewRow[],
    viewerUuid: string,
  ): Promise<NotePreview[]> {
    const ids = rows.map((r) => r.id);
    const [tagLinks, shares] = await Promise.all([
      this.noteOrganizationService.getTagLinksForDocuments(ids),
      this.noteService.getSharesForDocuments(ids),
    ]);

    const tagsByDoc = new Map<number, number[]>();
    for (const link of tagLinks) {
      const list = tagsByDoc.get(link.documentId) ?? [];
      list.push(link.tagId);
      tagsByDoc.set(link.documentId, list);
    }

    const sharesByDoc = new Map<number, string[]>();
    for (const share of shares) {
      if (share.uuid === viewerUuid) continue;
      const list = sharesByDoc.get(share.documentId) ?? [];
      list.push(share.uuid);
      sharesByDoc.set(share.documentId, list);
    }

    return rows.map(({ contentHead, ...row }) => ({
      ...row,
      snippet: toSnippet(contentHead, row.title),
      tags: tagsByDoc.get(row.id) ?? [],
      sharedWith: sharesByDoc.get(row.id) ?? [],
      purgeAt: null,
    }));
  }

  // ==================== DOCUMENT MANAGEMENT ====================

  async getDocumentById(
    id: number,
    requesterUuid?: string,
  ): Promise<DocumentView> {
    try {
      return await this.documentService.getDocumentById(id, requesterUuid);
    } catch (error: any) {
      this.logger.error(`Error getting document ${id}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve document: ${error.message}`);
    }
  }

  async getHeldDocument(
    id: number,
    requesterUuid: string,
  ): Promise<DocumentDetails> {
    try {
      return await this.documentService.getHeldDocument(id, requesterUuid);
    } catch (error: any) {
      this.logger.error(`Error getting held document ${id}:`, error);
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve document: ${error.message}`);
    }
  }

  /** Proves the caller holds the note with at least `min` (403 otherwise). */
  async assertRole(id: number, uuid: string, min: MinRole): Promise<void> {
    try {
      await this.documentService.assertRole(id, uuid, min);
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      this.logger.error(`Error checking role on document ${id}:`, error);
      throw new Error(`Failed to check access: ${error.message}`);
    }
  }

  /** Runs a sharing/turn call, letting typed HTTP errors through as themselves. */
  private async guarded<T>(what: string, fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      this.logger.error(`Error ${what}:`, error);
      throw new Error(`Failed ${what}: ${error.message}`);
    }
  }

  // ==================== SHARING, PUBLIC LINK, TURN ====================

  getHolders(id: number, uuid: string): Promise<NoteHolderRow[]> {
    return this.guarded('listing holders', () =>
      this.documentService.getHolders(id, uuid),
    );
  }

  async shareWith(
    id: number,
    ownerUuid: string,
    targetUuid: string,
    role: 'editor' | 'viewer',
  ): Promise<{ success: boolean }> {
    await this.guarded('sharing note', () =>
      this.documentService.shareWith(id, ownerUuid, targetUuid, role),
    );
    return { success: true };
  }

  async setHolderRole(
    id: number,
    ownerUuid: string,
    targetUuid: string,
    role: 'editor' | 'viewer',
  ): Promise<{ success: boolean }> {
    await this.guarded('changing role', () =>
      this.documentService.setHolderRole(id, ownerUuid, targetUuid, role),
    );
    return { success: true };
  }

  async unshare(
    id: number,
    ownerUuid: string,
    targetUuid: string,
  ): Promise<{ success: boolean }> {
    await this.guarded('unsharing note', () =>
      this.documentService.unshare(id, ownerUuid, targetUuid),
    );
    return { success: true };
  }

  async leaveNote(id: number, uuid: string): Promise<{ success: boolean }> {
    await this.guarded('leaving note', () =>
      this.documentService.leave(id, uuid),
    );
    return { success: true };
  }

  searchPlayers(q: string, callerUuid: string): Promise<PlayerRow[]> {
    return this.guarded('searching players', () =>
      this.documentService.searchPlayers(q, callerUuid),
    );
  }

  enablePublicLink(id: number, ownerUuid: string): Promise<{ token: string }> {
    return this.guarded('enabling public link', () =>
      this.documentService.enablePublicLink(id, ownerUuid),
    );
  }

  async disablePublicLink(
    id: number,
    ownerUuid: string,
  ): Promise<{ success: boolean }> {
    await this.guarded('disabling public link', () =>
      this.documentService.disablePublicLink(id, ownerUuid),
    );
    return { success: true };
  }

  getPublicByToken(token: string): Promise<PublicNoteRow> {
    return this.guarded('reading public note', () =>
      this.documentService.getPublicByToken(token),
    );
  }

  takeTurn(id: number, uuid: string): Promise<TurnState> {
    return this.guarded('taking turn', () =>
      this.noteTurnService.take(id, uuid),
    );
  }

  heartbeatTurn(id: number, uuid: string): Promise<TurnState> {
    return this.guarded('renewing turn', () =>
      this.noteTurnService.heartbeat(id, uuid),
    );
  }

  releaseTurn(id: number, uuid: string): Promise<{ released: boolean }> {
    return this.guarded('releasing turn', () =>
      this.noteTurnService.release(id, uuid),
    );
  }

  requestTurn(id: number, uuid: string): Promise<{ requested: boolean }> {
    return this.guarded('requesting turn', () =>
      this.noteTurnService.request(id, uuid),
    );
  }

  async createDocument(
    createDocumentRequest: CreateDocumentRequest,
  ): Promise<DocumentDetails> {
    try {
      return await this.documentService.createDocument(createDocumentRequest);
    } catch (error: any) {
      this.logger.error('Error creating document:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to create document: ${error.message}`);
    }
  }

  async updateDocument(
    id: number,
    ownerUuid: string,
    updateDocumentRequest: UpdateDocumentRequest,
  ): Promise<DocumentView> {
    try {
      return await this.documentService.updateDocument(
        id,
        ownerUuid,
        updateDocumentRequest,
      );
    } catch (error: any) {
      this.logger.error(`Error updating document ${id}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to update document: ${error.message}`);
    }
  }

  async deleteDocument(
    id: number,
    ownerUuid: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      await this.documentService.deleteDocument(id, ownerUuid);
      return {
        success: true,
        message: 'Document deleted successfully',
      };
    } catch (error: any) {
      this.logger.error(`Error deleting document ${id}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to delete document: ${error.message}`);
    }
  }

  async saveDocument(
    id: number,
    ownerUuid: string,
    title: string,
    content: string,
    type: number,
  ): Promise<{ success: boolean; id: number }> {
    try {
      return await this.documentService.saveDocument(
        id,
        ownerUuid,
        title,
        content,
        type,
      );
    } catch (error: any) {
      this.logger.error(`Error saving document:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to save document: ${error.message}`);
    }
  }

  // ==================== NOTE MANAGEMENT ====================

  async getUserNotes(uuid: string): Promise<NotePreview[]> {
    try {
      const rows = await this.documentService.getUserDocuments(uuid);
      return await this.enrichNotes(rows, uuid);
    } catch (error: any) {
      this.logger.error(`Error getting notes for user ${uuid}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve notes: ${error.message}`);
    }
  }

  /** One entry per live held note: its wiki-link titles and a body snippet. */
  async getLinkIndex(uuid: string): Promise<NoteLinkIndexEntry[]> {
    const rows = await this.documentService.getLinkSources(uuid);
    return rows.map((row) => ({
      id: row.id,
      links: extractWikiTitles(row.content),
      snippet: toSnippet(row.content, row.title),
    }));
  }

  /** Title-or-body search over the caller's live held notes (max 30). */
  async searchNotes(uuid: string, q: string): Promise<NoteSearchHit[]> {
    const rows = await this.documentService.searchNotes(uuid, q);
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      ...toSearchWindow(row.content, q),
    }));
  }

  /** Days a trashed note survives before the retention sweep deletes it (0 = never purged). */
  getTrashRetentionDays(): number {
    return Math.max(0, Math.floor(env.RETENTION_NOTE_TRASH_DAYS));
  }

  async getTrashedNotes(uuid: string): Promise<NotePreview[]> {
    try {
      const rows = await this.documentService.getTrashedDocuments(uuid);
      const notes = await this.enrichNotes(rows, uuid);
      // The retention sweep hard-deletes trashed notes after this many days
      // (0 = never), so the client reads the date instead of hardcoding 30.
      const days = env.RETENTION_NOTE_TRASH_DAYS;
      return notes.map((note) => ({
        ...note,
        purgeAt:
          days > 0 && note.deletedAt
            ? new Date(note.deletedAt.getTime() + days * 24 * 60 * 60 * 1000)
            : null,
      }));
    } catch (error: any) {
      this.logger.error(`Error getting trash for user ${uuid}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve trash: ${error.message}`);
    }
  }

  async restoreDocument(id: number, ownerUuid: string): Promise<DocumentView> {
    try {
      return await this.documentService.restoreDocument(id, ownerUuid);
    } catch (error: any) {
      this.logger.error(`Error restoring document ${id}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to restore document: ${error.message}`);
    }
  }

  async purgeDocument(
    id: number,
    ownerUuid: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      await this.documentService.purgeDocument(id, ownerUuid);
      return { success: true, message: 'Document permanently deleted' };
    } catch (error: any) {
      this.logger.error(`Error purging document ${id}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to delete document: ${error.message}`);
    }
  }

  async getDocumentShares(documentId: number): Promise<string[]> {
    try {
      return await this.noteService.getShares(documentId);
    } catch (error: any) {
      this.logger.error(`Error getting shares for ${documentId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve shares: ${error.message}`);
    }
  }

  // ==================== FOLDERS ====================

  async getFolders(uuid: string): Promise<FolderRow[]> {
    try {
      return await this.noteOrganizationService.getFolders(uuid);
    } catch (error: any) {
      this.logger.error(`Error getting folders for ${uuid}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve folders: ${error.message}`);
    }
  }

  async createFolder(req: CreateFolderRequest): Promise<FolderRow> {
    try {
      return await this.noteOrganizationService.createFolder(req);
    } catch (error: any) {
      this.logger.error('Error creating folder:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to create folder: ${error.message}`);
    }
  }

  async updateFolder(
    id: number,
    ownerUuid: string,
    data: { name?: string; color?: string; parentId?: number | null },
  ): Promise<FolderRow> {
    try {
      return await this.noteOrganizationService.updateFolder(
        id,
        ownerUuid,
        data,
      );
    } catch (error: any) {
      this.logger.error(`Error updating folder ${id}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to update folder: ${error.message}`);
    }
  }

  async deleteFolder(
    id: number,
    ownerUuid: string,
  ): Promise<{ success: boolean }> {
    try {
      return await this.noteOrganizationService.deleteFolder(id, ownerUuid);
    } catch (error: any) {
      this.logger.error(`Error deleting folder ${id}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to delete folder: ${error.message}`);
    }
  }

  // ==================== TEMPLATES ====================

  async getTemplates(uuid: string): Promise<NoteTemplateRow[]> {
    try {
      return await this.noteTemplateService.list(uuid);
    } catch (error: any) {
      this.logger.error('Error list templates:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to list templates: ${error.message}`);
    }
  }

  async createTemplateFromNote(
    uuid: string,
    noteId: number,
    name: string,
  ): Promise<NoteTemplateRow> {
    try {
      return await this.noteTemplateService.createFromNote(uuid, noteId, name);
    } catch (error: any) {
      this.logger.error('Error create template:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to create template: ${error.message}`);
    }
  }

  async renameTemplate(
    id: number,
    uuid: string,
    name: string,
  ): Promise<NoteTemplateRow> {
    try {
      return await this.noteTemplateService.rename(id, uuid, name);
    } catch (error: any) {
      this.logger.error('Error rename template:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to rename template: ${error.message}`);
    }
  }

  async deleteTemplate(
    id: number,
    uuid: string,
  ): Promise<{ success: boolean }> {
    try {
      return await this.noteTemplateService.remove(id, uuid);
    } catch (error: any) {
      this.logger.error('Error delete template:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to delete template: ${error.message}`);
    }
  }

  // ==================== CAPTURES ====================

  async getCaptures(uuid: string): Promise<NoteCaptureRow[]> {
    try {
      return await this.noteCaptureService.list(uuid);
    } catch (error: any) {
      this.logger.error('Error list captures:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to list captures: ${error.message}`);
    }
  }

  async createCapture(
    uuid: string,
    request: CreateCaptureRequest,
  ): Promise<NoteCaptureRow> {
    try {
      return await this.noteCaptureService.create(uuid, request);
    } catch (error: any) {
      this.logger.error('Error create capture:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to create capture: ${error.message}`);
    }
  }

  async deleteCapture(id: number, uuid: string): Promise<{ success: boolean }> {
    try {
      return await this.noteCaptureService.remove(id, uuid);
    } catch (error: any) {
      this.logger.error('Error delete capture:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to delete capture: ${error.message}`);
    }
  }

  async convertCapture(
    id: number,
    uuid: string,
  ): Promise<{ id: number; success: boolean }> {
    try {
      return await this.noteCaptureService.convertToNote(id, uuid);
    } catch (error: any) {
      this.logger.error('Error convert capture:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to convert capture: ${error.message}`);
    }
  }

  async appendCapture(
    id: number,
    uuid: string,
    documentId: number,
  ): Promise<{ documentId: number; success: boolean }> {
    try {
      return await this.noteCaptureService.appendToNote(id, uuid, documentId);
    } catch (error: any) {
      this.logger.error('Error append capture:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to append capture: ${error.message}`);
    }
  }

  // ==================== TAGS ====================

  async getTags(uuid: string): Promise<TagRow[]> {
    try {
      return await this.noteOrganizationService.getTags(uuid);
    } catch (error: any) {
      this.logger.error(`Error getting tags for ${uuid}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve tags: ${error.message}`);
    }
  }

  async createTag(req: CreateTagRequest): Promise<TagRow> {
    try {
      return await this.noteOrganizationService.createTag(req);
    } catch (error: any) {
      this.logger.error('Error creating tag:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to create tag: ${error.message}`);
    }
  }

  async updateTag(
    id: number,
    ownerUuid: string,
    data: { label?: string; color?: string },
  ): Promise<{ success: boolean }> {
    try {
      return await this.noteOrganizationService.updateTag(id, ownerUuid, data);
    } catch (error: any) {
      this.logger.error(`Error updating tag ${id}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to update tag: ${error.message}`);
    }
  }

  async deleteTag(
    id: number,
    ownerUuid: string,
  ): Promise<{ success: boolean }> {
    try {
      return await this.noteOrganizationService.deleteTag(id, ownerUuid);
    } catch (error: any) {
      this.logger.error(`Error deleting tag ${id}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to delete tag: ${error.message}`);
    }
  }

  async toggleNoteTag(
    documentId: number,
    tagId: number,
  ): Promise<{ success: boolean; applied: boolean }> {
    try {
      return await this.noteOrganizationService.toggleTag(documentId, tagId);
    } catch (error: any) {
      this.logger.error(`Error toggling tag ${tagId} on ${documentId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to toggle tag: ${error.message}`);
    }
  }

  // ==================== VERSIONS ====================

  async getVersions(documentId: number): Promise<VersionRow[]> {
    try {
      return await this.noteOrganizationService.getVersions(documentId);
    } catch (error: any) {
      this.logger.error(`Error getting versions for ${documentId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve versions: ${error.message}`);
    }
  }

  /**
   * "Guardar esta versión": a version the player names. A named version is
   * never pruned, so the name is required (an unnamed one would be an
   * automatic version in disguise) and the safety-copy sentinel is reserved.
   */
  async snapshotVersion(
    documentId: number,
    label: string | undefined,
    authorUuid: string,
  ): Promise<VersionRow> {
    const name = label?.trim();
    try {
      if (!name) {
        throw new BadRequestException('Ponle un nombre a la versión');
      }
      if (name.length > 255 || name === BEFORE_RESTORE_LABEL) {
        throw new BadRequestException('Nombre de versión no válido');
      }
      return await this.writeVersion(documentId, name, authorUuid);
    } catch (error: any) {
      this.logger.error(`Error snapshotting ${documentId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to snapshot note: ${error.message}`);
    }
  }

  // Writing history is the editor's: the role is proved against the REQUESTER
  // (never an anonymous read) before the content is copied. Content is read
  // from the row itself, never through the holder view.
  private async writeVersion(
    documentId: number,
    label: string,
    authorUuid: string,
  ): Promise<VersionRow> {
    await this.documentService.assertRole(documentId, authorUuid, 'editor');
    const document = await this.documentService.getHeldDocument(
      documentId,
      authorUuid,
    );
    return this.noteOrganizationService.createVersion({
      documentId,
      content: document.content,
      label,
      authorUuid,
    });
  }

  // Keeps the current content as a ':before-restore' version first (so nothing
  // is lost), then replaces the live content with the chosen version's.
  async restoreVersion(
    versionId: number,
    ownerUuid: string,
  ): Promise<DocumentView> {
    try {
      const version = await this.noteOrganizationService.getVersion(versionId);
      if (!version) {
        throw new NotFoundException('Versión no encontrada');
      }
      // Prove the caller holds the note BEFORE any write: the safety copy
      // below would otherwise land on a note that is not theirs.
      await this.documentService.assertRole(
        version.documentId,
        ownerUuid,
        'editor',
      );
      await this.writeVersion(
        version.documentId,
        BEFORE_RESTORE_LABEL,
        ownerUuid,
      );
      // updateDocument re-checks the role on the document the version belongs
      // to, bumps the revision and, being a content change, may add an
      // automatic version of the restored text.
      return await this.documentService.updateDocument(
        version.documentId,
        ownerUuid,
        { content: version.content },
      );
    } catch (error: any) {
      this.logger.error(`Error restoring version ${versionId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to restore version: ${error.message}`);
    }
  }

  async createNoteWithUser(
    createNoteRequest: CreateNoteWithUserRequest,
  ): Promise<{ id: number; success: boolean }> {
    try {
      const document = await this.documentService.createDocument({
        title: createNoteRequest.title,
        content: createNoteRequest.content,
        type: createNoteRequest.type,
      });

      await this.noteService.addNoteToUser(
        document.id,
        createNoteRequest.uuid,
        'owner',
      );

      return { id: document.id, success: true };
    } catch (error: any) {
      this.logger.error('Error creating note with user:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to create note: ${error.message}`);
    }
  }

  // ==================== NEWS MANAGEMENT ====================

  async getAllNews(): Promise<NewsResponse> {
    try {
      return await this.newsService.getAllNews();
    } catch (error: any) {
      this.logger.error('Error getting all news:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve news: ${error.message}`);
    }
  }

  async getPublishedNews(): Promise<NewsResponse> {
    try {
      return await this.newsService.getPublishedNews();
    } catch (error: any) {
      this.logger.error('Error getting published news:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve published news: ${error.message}`);
    }
  }

  async getNewsById(newsId: number): Promise<NewsDetails> {
    try {
      return await this.newsService.getNewsById(newsId);
    } catch (error: any) {
      this.logger.error(`Error getting news ${newsId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve news: ${error.message}`);
    }
  }

  /**
   * The reader-facing lookup. `getNewsById` cannot itself refuse drafts — it is
   * what `createNews` calls to return the article it just made, which is
   * unpublished by definition — so the published check lives here, on the path
   * the @Public() route uses. Without it, ids are sequential integers and every
   * draft is one guess away.
   *
   * 404 rather than 403: to an anonymous reader an unpublished article should
   * not exist, and 403 would confirm that the id is real.
   */
  async getPublishedNewsById(newsId: number): Promise<NewsDetails> {
    // A missing id is a 404 like a draft, not a 500 (getNewsById throws a bare Error on a miss).
    const news = await this.newsService.findNewsById(newsId);
    if (!news || !news.published) {
      throw new NotFoundException(`News ${newsId} not found`);
    }
    return news;
  }

  async getFeaturedNews(): Promise<NewsDetails | null> {
    try {
      return await this.newsService.getFeaturedNews();
    } catch (error: any) {
      this.logger.error('Error getting featured news:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve featured news: ${error.message}`);
    }
  }

  async createNews(createNewsRequest: CreateNewsRequest): Promise<NewsDetails> {
    try {
      return await this.newsService.createNews(createNewsRequest);
    } catch (error: any) {
      this.logger.error('Error creating news:', error);
      if (error instanceof NewsRuleError) {
        throw new BadRequestException(error.message);
      }
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to create news: ${error.message}`);
    }
  }

  async updateNews(
    newsId: number,
    updateNewsRequest: UpdateNewsRequest,
  ): Promise<NewsDetails> {
    try {
      return await this.newsService.updateNews(newsId, updateNewsRequest);
    } catch (error: any) {
      this.logger.error(`Error updating news ${newsId}:`, error);
      if (error instanceof NewsRuleError) {
        throw new BadRequestException(error.message);
      }
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to update news: ${error.message}`);
    }
  }

  async deleteNews(
    newsId: number,
  ): Promise<{ success: boolean; message: string }> {
    try {
      await this.newsService.deleteNews(newsId);
      return {
        success: true,
        message: 'News deleted successfully',
      };
    } catch (error: any) {
      this.logger.error(`Error deleting news ${newsId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to delete news: ${error.message}`);
    }
  }

  async updateNewsStatus(
    publishedIds: number[],
    featuredId: number,
  ): Promise<{ success: boolean }> {
    try {
      return await this.newsService.updateNewsStatus(publishedIds, featuredId);
    } catch (error: any) {
      this.logger.error('Error updating news status:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to update news status: ${error.message}`);
    }
  }

  async saveNews(
    news: CreateNewsRequest,
    newsId: number,
  ): Promise<{ success: boolean; id: number }> {
    try {
      return await this.newsService.saveNews(news, newsId);
    } catch (error: any) {
      this.logger.error('Error saving news:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to save news: ${error.message}`);
    }
  }

  // ==================== NEWS COMMENTS ====================

  async getNewsComments(newsId: number): Promise<NewsCommentRow[]> {
    try {
      return await this.newsService.getComments(newsId);
    } catch (error: any) {
      this.logger.error(`Error getting comments for news ${newsId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve comments: ${error.message}`);
    }
  }

  async addNewsComment(
    newsId: number,
    uuid: string,
    body: string,
  ): Promise<NewsCommentRow> {
    try {
      return await this.newsService.addComment(newsId, uuid, body);
    } catch (error: any) {
      this.logger.error(`Error adding comment to news ${newsId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to add comment: ${error.message}`);
    }
  }

  async deleteNewsComment(
    commentId: number,
  ): Promise<{ success: boolean; message: string }> {
    try {
      await this.newsService.removeComment(commentId);
      return { success: true, message: 'Comment deleted successfully' };
    } catch (error: any) {
      this.logger.error(`Error deleting comment ${commentId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to delete comment: ${error.message}`);
    }
  }

  // ==================== NEWS CLAPS ====================

  async clapNews(newsId: number): Promise<{ id: number; claps: number }> {
    try {
      return await this.newsService.clapNews(newsId);
    } catch (error: any) {
      this.logger.error(`Error clapping news ${newsId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to clap news: ${error.message}`);
    }
  }

  // ==================== EDITORIAL BOARD & ISSUES ====================

  async getEditorialBoard(): Promise<EditorialBoardRow[]> {
    try {
      return await this.newsService.getEditorialBoard();
    } catch (error: any) {
      this.logger.error('Error getting editorial board:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve editorial board: ${error.message}`);
    }
  }

  async getNewsIssues(): Promise<NewsIssueRow[]> {
    try {
      return await this.newsService.getIssues();
    } catch (error: any) {
      this.logger.error('Error getting news issues:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve news issues: ${error.message}`);
    }
  }

  // ==================== NEWSLETTER ====================

  async subscribeNewsletter(email: string): Promise<{ success: boolean }> {
    try {
      return await this.newsService.subscribeNewsletter(email);
    } catch (error: any) {
      this.logger.error('Error subscribing to newsletter:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to subscribe to newsletter: ${error.message}`);
    }
  }

  // ==================== VALIDATION METHODS ====================

  async validateDocumentAccess(
    documentId: number,
    uuid: string,
  ): Promise<boolean> {
    try {
      return await this.noteService.validateUserHasAccess(documentId, uuid);
    } catch (error: any) {
      this.logger.error(`Error validating document access:`, error);
      return false;
    }
  }
}
