import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DOCUMENTS_REPOSITORY_TOKEN } from '../repositories/interfaces/documents.repository.token';
import { IDocumentsRepository } from '../repositories/interfaces/documents.repository.interface';
import {
  DocumentDetails,
  NotePreview,
  NoteBodyRow,
  NoteHolderRow,
  PlayerRow,
  PublicNoteRow,
} from '../repositories/documents.repository';
import {
  NoteHolderRole,
  RotomDocument,
} from '@/_db/schema/SmartRotomDocuments';
import { countWords } from './note-organization.service';
import { sanitizeRichText } from '@/common/html/sanitize-rich-text';

/** rotom_documents.content is a TEXT column: 65535 bytes. */
const MAX_CONTENT_BYTES = 65535;

function assertContentFits(content: string): void {
  if (Buffer.byteLength(content, 'utf8') > MAX_CONTENT_BYTES) {
    throw new BadRequestException('La nota es demasiado grande');
  }
}

/** viewer reads; editor writes title/content; owner does everything else. */
export type MinRole = NoteHolderRole;
const ROLE_RANK: Record<NoteHolderRole, number> = {
  viewer: 1,
  editor: 2,
  owner: 3,
};

/**
 * A content-changing save writes an automatic version when the note's newest
 * automatic one is older than this (D12). A code constant on purpose: nobody
 * tunes it per environment.
 */
export const NOTE_AUTO_SNAPSHOT_MINUTES = 10;

/** The edit turn lapses this long after its last heartbeat. */
export const TURN_TTL_MS = 90_000;

export interface NoteTurnView {
  name: string;
  expiresAt: Date;
  /** True when the caller is the one holding the turn. */
  mine: boolean;
}

/** A note as one holder sees it: the row plus their role, turn and revision. */
export interface DocumentView extends DocumentDetails {
  role: NoteHolderRole;
  revision: number;
  /** The public link token; only the owner is ever given it. */
  publicToken: string | null;
  turn: NoteTurnView | null;
}

export interface CreateDocumentRequest {
  title: string;
  content: string;
  type: number;
  public?: boolean;
}

export interface UpdateDocumentRequest {
  title?: string;
  content?: string;
  type?: number;
  public?: boolean;
  pinned?: boolean;
  folderId?: number | null;
  /** Revision the editor's copy was loaded at; a stale one answers 409. */
  baseRevision?: number;
}

function toDetails(row: RotomDocument): DocumentDetails {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    type: row.type,
    public: row.public,
    pinned: row.pinned,
    folderId: row.folderId,
    deletedAt: row.deletedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Notes.
 *
 * Every mutating method takes the OWNER's uuid and proves the caller holds a
 * `rotom_user_documents` row for that note before touching it. Taking an id
 * alone and checking only that the row exists lets any caller edit, trash or
 * permanently purge anyone else's notes by guessing an integer. The owner uuid
 * comes from the JWT, never from the request.
 */
@Injectable()
export class DocumentService {
  private readonly logger = new Logger(DocumentService.name);

  constructor(
    @Inject(DOCUMENTS_REPOSITORY_TOKEN)
    private readonly documentsRepository: IDocumentsRepository,
  ) {}

  /**
   * Proves the caller holds the note with at least `min`, and returns their
   * role. A stranger is 403 'no te pertenece'; a holder below `min` is 403 with
   * the role they would need. The uuid comes from the JWT, never the request.
   */
  async assertRole(
    id: number,
    uuid: string,
    min: MinRole,
  ): Promise<NoteHolderRole> {
    const link = await this.documentsRepository.findDocumentUserAssociation(
      id,
      uuid,
    );
    if (!link) {
      throw new ForbiddenException('Esta nota no te pertenece');
    }
    if (ROLE_RANK[link.role] < ROLE_RANK[min]) {
      throw new ForbiddenException(
        min === 'owner'
          ? 'Solo el propietario puede hacer esto'
          : 'No tienes permiso para editar esta nota',
      );
    }
    return link.role;
  }

  private async requireRow(id: number): Promise<RotomDocument> {
    if (!id || id <= 0) {
      throw new BadRequestException('Identificador de nota inválido');
    }
    const document = await this.documentsRepository.findDocumentById(id);
    if (!document) {
      throw new NotFoundException('Nota no encontrada');
    }
    return document;
  }

  private async requireDocument(id: number): Promise<DocumentDetails> {
    return toDetails(await this.requireRow(id));
  }

  private async buildView(
    row: RotomDocument,
    role: NoteHolderRole,
    viewerUuid: string,
    now: Date = new Date(),
  ): Promise<DocumentView> {
    let turn: NoteTurnView | null = null;
    if (row.turnUuid && row.turnExpiresAt && row.turnExpiresAt > now) {
      const name = await this.documentsRepository.findPlayerName(row.turnUuid);
      turn = {
        name: name ?? '',
        expiresAt: row.turnExpiresAt,
        mine: row.turnUuid === viewerUuid,
      };
    }
    return {
      ...toDetails(row),
      role,
      revision: row.revision,
      publicToken: role === 'owner' ? row.publicToken : null,
      turn,
    };
  }

  /**
   * Readable by its holders only (viewer and up). There is no public shortcut
   * here any more: a public note is read through its unguessable token
   * (`getPublicByToken`), never by integer id.
   */
  async getDocumentById(
    id: number,
    requesterUuid?: string,
  ): Promise<DocumentView> {
    const row = await this.requireRow(id);
    if (!requesterUuid) {
      throw new ForbiddenException('Esta nota es privada');
    }
    const role = await this.assertRole(id, requesterUuid, 'viewer');
    return this.buildView(row, role, requesterUuid);
  }

  /**
   * Proves the caller HOLDS the note (any role). Its shares, tags and versions
   * belong to its holders only.
   */
  async getHeldDocument(
    id: number,
    requesterUuid: string,
  ): Promise<DocumentDetails> {
    const document = await this.requireDocument(id);
    await this.assertRole(id, requesterUuid, 'viewer');
    return document;
  }

  async getUserDocuments(uuid: string): Promise<NotePreview[]> {
    return this.documentsRepository.findUserDocuments(uuid);
  }

  async getLinkSources(uuid: string): Promise<NoteBodyRow[]> {
    return this.documentsRepository.findLinkSources(uuid);
  }

  async searchNotes(uuid: string, q: string): Promise<NoteBodyRow[]> {
    return this.documentsRepository.searchNotes(uuid, q);
  }

  async getTrashedDocuments(uuid: string): Promise<NotePreview[]> {
    return this.documentsRepository.findTrashedDocuments(uuid);
  }

  async createDocument(
    createDocumentRequest: CreateDocumentRequest,
  ): Promise<DocumentDetails> {
    const { title, content, type, public: isPublic } = createDocumentRequest;

    if (!title || !content) {
      throw new BadRequestException('Título y contenido son obligatorios');
    }

    if (type === undefined || type === null) {
      throw new BadRequestException('El tipo de nota es obligatorio');
    }

    // Notes are CKEditor documents too — same allowlist, same reason as
    // `news.service.ts`. Both note editors and the version restore path
    // reach the database through here, so this is the one choke point.
    const cleanContent = sanitizeRichText(content).trim();
    assertContentFits(cleanContent);

    const result = await this.documentsRepository.createDocument({
      title: title.trim(),
      content: cleanContent,
      type,
      public: isPublic ?? false,
    });

    return this.requireDocument(result.insertId);
  }

  async updateDocument(
    id: number,
    uuid: string,
    updateDocumentRequest: UpdateDocumentRequest,
  ): Promise<DocumentView> {
    const current = await this.requireDocument(id);
    // Title and content are the editor's; every other field is the owner's.
    const ownerOnly =
      updateDocumentRequest.type !== undefined ||
      updateDocumentRequest.public !== undefined ||
      updateDocumentRequest.pinned !== undefined ||
      updateDocumentRequest.folderId !== undefined;
    const role = await this.assertRole(
      id,
      uuid,
      ownerOnly ? 'owner' : 'editor',
    );

    const updateData: Omit<UpdateDocumentRequest, 'baseRevision'> = {};

    if (updateDocumentRequest.title !== undefined) {
      updateData.title = updateDocumentRequest.title.trim();
    }

    if (updateDocumentRequest.content !== undefined) {
      updateData.content = sanitizeRichText(
        updateDocumentRequest.content,
      ).trim();
      assertContentFits(updateData.content);
    }

    if (updateDocumentRequest.type !== undefined) {
      updateData.type = updateDocumentRequest.type;
    }

    if (updateDocumentRequest.public !== undefined) {
      updateData.public = updateDocumentRequest.public;
    }

    if (updateDocumentRequest.pinned !== undefined) {
      updateData.pinned = updateDocumentRequest.pinned;
    }

    if (updateDocumentRequest.folderId !== undefined) {
      updateData.folderId = updateDocumentRequest.folderId;
    }

    const changesText =
      updateData.title !== undefined || updateData.content !== undefined;
    const baseRevision = changesText
      ? updateDocumentRequest.baseRevision
      : undefined;

    const applied = await this.documentsRepository.updateDocument(
      id,
      updateData,
      { bumpRevision: changesText, expectedRevision: baseRevision },
    );
    if (!applied) {
      // The generic 409: the client branches on the status, so no new error
      // code. It reloads the note to learn the current revision.
      throw new ConflictException(
        'La nota cambió mientras la editabas. Recarga para ver la última versión.',
      );
    }
    if (
      updateData.content !== undefined &&
      updateData.content !== current.content
    ) {
      await this.snapshotIfDue(id, updateData.content, uuid);
    }
    return this.buildView(await this.requireRow(id), role, uuid);
  }

  /**
   * Automatic history (D12): the content just saved becomes a version when the
   * note's newest automatic one is older than NOTE_AUTO_SNAPSHOT_MINUTES (or
   * there is none). Best effort: the save has already landed, and history
   * failing must never turn it into an error.
   */
  private async snapshotIfDue(
    id: number,
    content: string,
    authorUuid: string,
  ): Promise<void> {
    try {
      const latest = await this.documentsRepository.findLatestAutoVersion(id);
      const dueBefore = Date.now() - NOTE_AUTO_SNAPSHOT_MINUTES * 60_000;
      if (latest && latest.createdAt.getTime() > dueBefore) return;
      await this.documentsRepository.insertVersion({
        documentId: id,
        label: null,
        content,
        authorUuid,
        words: countWords(content),
      });
    } catch (error: any) {
      this.logger.error(
        `Automatic snapshot of note ${id} failed: ${error?.message}`,
      );
    }
  }

  // Soft delete: moves the document to the trash (recoverable).
  async deleteDocument(id: number, ownerUuid: string): Promise<void> {
    await this.requireDocument(id);
    await this.assertRole(id, ownerUuid, 'owner');
    await this.documentsRepository.softDeleteDocument(id);
  }

  async restoreDocument(id: number, ownerUuid: string): Promise<DocumentView> {
    await this.requireDocument(id);
    await this.assertRole(id, ownerUuid, 'owner');
    await this.documentsRepository.restoreDocument(id);
    return this.buildView(await this.requireRow(id), 'owner', ownerUuid);
  }

  // Permanent removal (cascades to tags/versions/shares via FKs).
  async purgeDocument(id: number, ownerUuid: string): Promise<void> {
    await this.requireDocument(id);
    await this.assertRole(id, ownerUuid, 'owner');
    await this.documentsRepository.deleteDocument(id);
  }

  // ==================== SHARING (RF-31, RF-32) ====================

  /** Everyone with access, owner first. Any holder may look. */
  async getHolders(id: number, uuid: string): Promise<NoteHolderRow[]> {
    await this.requireDocument(id);
    await this.assertRole(id, uuid, 'viewer');
    return this.documentsRepository.findHolders(id);
  }

  /** Owner adds a player as viewer or editor; an existing holder just changes role. */
  async shareWith(
    id: number,
    ownerUuid: string,
    targetUuid: string,
    role: 'editor' | 'viewer',
  ): Promise<void> {
    await this.requireDocument(id);
    await this.assertRole(id, ownerUuid, 'owner');
    if (targetUuid === ownerUuid) {
      throw new BadRequestException('Ya eres el propietario de esta nota');
    }
    const name = await this.documentsRepository.findPlayerName(targetUuid);
    if (name === null) {
      throw new NotFoundException('Jugador no encontrado');
    }
    const existing = await this.documentsRepository.findDocumentUserAssociation(
      id,
      targetUuid,
    );
    if (existing) {
      if (existing.role === 'owner') {
        throw new BadRequestException('No se puede cambiar al propietario');
      }
      await this.documentsRepository.setHolderRole(id, targetUuid, role);
      return;
    }
    await this.documentsRepository.addDocumentToUser(id, targetUuid, role);
  }

  async setHolderRole(
    id: number,
    ownerUuid: string,
    targetUuid: string,
    role: 'editor' | 'viewer',
  ): Promise<void> {
    await this.requireDocument(id);
    await this.assertRole(id, ownerUuid, 'owner');
    const existing = await this.documentsRepository.findDocumentUserAssociation(
      id,
      targetUuid,
    );
    if (!existing) {
      throw new NotFoundException('Esa persona no tiene acceso a la nota');
    }
    if (existing.role === 'owner') {
      throw new BadRequestException('No se puede cambiar al propietario');
    }
    await this.documentsRepository.setHolderRole(id, targetUuid, role);
  }

  /** Owner revokes a sharee. The owner's own row can never be removed. */
  async unshare(
    id: number,
    ownerUuid: string,
    targetUuid: string,
  ): Promise<void> {
    await this.requireDocument(id);
    await this.assertRole(id, ownerUuid, 'owner');
    const existing = await this.documentsRepository.findDocumentUserAssociation(
      id,
      targetUuid,
    );
    if (!existing) {
      throw new NotFoundException('Esa persona no tiene acceso a la nota');
    }
    if (existing.role === 'owner') {
      throw new BadRequestException('No se puede quitar al propietario');
    }
    await this.documentsRepository.releaseTurn(id, targetUuid);
    await this.documentsRepository.removeDocumentFromUser(id, targetUuid);
  }

  /** 'Dejar de ver esta nota': a sharee drops only their own row. */
  async leave(id: number, uuid: string): Promise<void> {
    await this.requireDocument(id);
    const role = await this.assertRole(id, uuid, 'viewer');
    if (role === 'owner') {
      throw new BadRequestException(
        'El propietario no puede dejar su nota; elimínala en su lugar',
      );
    }
    await this.documentsRepository.releaseTurn(id, uuid);
    await this.documentsRepository.removeDocumentFromUser(id, uuid);
  }

  /** Name prefix lookup for the share picker; never returns the caller. */
  async searchPlayers(q: string, callerUuid: string): Promise<PlayerRow[]> {
    return this.documentsRepository.searchPlayers(q, callerUuid);
  }

  // ==================== PUBLIC LINK (RF-34) ====================

  /** Owner turns the public link on; an existing token is kept, not rotated. */
  async enablePublicLink(
    id: number,
    ownerUuid: string,
  ): Promise<{ token: string }> {
    const row = await this.requireRow(id);
    await this.assertRole(id, ownerUuid, 'owner');
    if (row.publicToken) return { token: row.publicToken };
    const token = randomBytes(32).toString('base64url');
    await this.documentsRepository.setPublicToken(id, token);
    return { token };
  }

  async disablePublicLink(id: number, ownerUuid: string): Promise<void> {
    await this.requireDocument(id);
    await this.assertRole(id, ownerUuid, 'owner');
    await this.documentsRepository.setPublicToken(id, null);
  }

  /** The only unauthenticated read: a live note by its unguessable token. */
  async getPublicByToken(token: string): Promise<PublicNoteRow> {
    const note = token
      ? await this.documentsRepository.findLiveDocumentByPublicToken(token)
      : null;
    if (!note) {
      throw new NotFoundException('Enlace no válido');
    }
    return note;
  }

  /** `id === 0` creates; the caller is responsible for linking a new note. */
  async saveDocument(
    id: number,
    ownerUuid: string,
    title: string,
    content: string,
    type: number,
  ): Promise<{ success: boolean; id: number }> {
    if (id === 0) {
      const newDocument = await this.createDocument({ title, content, type });
      await this.documentsRepository.addDocumentToUser(
        newDocument.id,
        ownerUuid,
        'owner',
      );
      return { success: true, id: newDocument.id };
    }

    // The type is the owner's to change; an editor saving through this route
    // writes title and content only.
    const role = await this.assertRole(id, ownerUuid, 'viewer');
    const updatedDocument = await this.updateDocument(id, ownerUuid, {
      title,
      content,
      ...(role === 'owner' ? { type } : {}),
    });
    return { success: true, id: updatedDocument.id };
  }
}
