import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DocumentService } from './document.service';
import { DOCUMENTS_REPOSITORY_TOKEN } from '../repositories/interfaces/documents.repository.token';

const OWNER = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
const STRANGER = '11111111-2222-3333-4444-555555555555';

const mockRepo = {
  findDocumentById: jest.fn(),
  findUserDocuments: jest.fn(),
  createDocument: jest.fn(),
  updateDocument: jest.fn(),
  softDeleteDocument: jest.fn(),
  // Ownership is proven through the join table, so every mutating test needs it.
  findDocumentUserAssociation: jest.fn(),
  addDocumentToUser: jest.fn(),
  deleteDocument: jest.fn(),
  restoreDocument: jest.fn(),
  setHolderRole: jest.fn(),
  removeDocumentFromUser: jest.fn(),
  releaseTurn: jest.fn(),
  findHolders: jest.fn(),
  findPlayerName: jest.fn(),
  searchPlayers: jest.fn(),
  setPublicToken: jest.fn(),
  findLiveDocumentByPublicToken: jest.fn(),
  findLatestAutoVersion: jest.fn(),
  insertVersion: jest.fn(),
};

const SHAREE = '99999999-8888-7777-6666-555555555555';

const mockDocument = {
  id: 1,
  title: 'Notes',
  content: 'Hello',
  type: 1,
  public: false,
  pinned: false,
  folderId: null,
  revision: 0,
  publicToken: null,
  turnUuid: null,
  turnExpiresAt: null,
} as any;

/** The caller's access row with the given role. */
const holds = (role: 'owner' | 'editor' | 'viewer', uuid = OWNER) =>
  mockRepo.findDocumentUserAssociation.mockResolvedValue({
    documentId: 1,
    uuid,
    role,
  });

describe('DocumentService', () => {
  let service: DocumentService;

  beforeEach(async () => {
    jest.clearAllMocks();
    // Default: the caller holds the document. Tests that check the 403 path
    // override this.
    holds('owner');
    mockRepo.updateDocument.mockResolvedValue(true);
    mockRepo.findLatestAutoVersion.mockResolvedValue(null);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentService,
        { provide: DOCUMENTS_REPOSITORY_TOKEN, useValue: mockRepo },
      ],
    }).compile();

    service = module.get<DocumentService>(DocumentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── getDocumentById ──────────────────────────────────────────────────────────

  describe('getDocumentById()', () => {
    it('returns the document when found', async () => {
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);

      await expect(service.getDocumentById(1, OWNER)).resolves.toMatchObject({
        id: 1,
        title: 'Notes',
        role: 'owner',
        revision: 0,
        turn: null,
      });
      expect(mockRepo.findDocumentById).toHaveBeenCalledWith(1);
    });

    it('throws when id is 0', async () => {
      await expect(service.getDocumentById(0, OWNER)).rejects.toThrow(
        'Identificador de nota inválido',
      );
      expect(mockRepo.findDocumentById).not.toHaveBeenCalled();
    });

    it('throws when document not found', async () => {
      mockRepo.findDocumentById.mockResolvedValue(null);

      await expect(service.getDocumentById(99, OWNER)).rejects.toThrow(
        'Nota no encontrada',
      );
    });
  });

  // ─── getHeldDocument (SEC1) ───────────────────────────────────────────────────

  describe('getHeldDocument()', () => {
    it('returns the document to a holder', async () => {
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);

      await expect(service.getHeldDocument(1, OWNER)).resolves.toMatchObject({
        id: 1,
        title: 'Notes',
      });
    });

    it('refuses a non-holder even when the note is public', async () => {
      mockRepo.findDocumentById.mockResolvedValue({
        ...mockDocument,
        public: true,
      });
      mockRepo.findDocumentUserAssociation.mockResolvedValue(null);

      await expect(service.getHeldDocument(1, STRANGER)).rejects.toThrow(
        'Esta nota no te pertenece',
      );
    });

    it('getDocumentById no longer serves a public note by id to a non-holder', async () => {
      mockRepo.findDocumentById.mockResolvedValue({
        ...mockDocument,
        public: true,
        publicToken: 'tok',
      });
      mockRepo.findDocumentUserAssociation.mockResolvedValue(null);

      await expect(service.getDocumentById(1, STRANGER)).rejects.toThrow(
        'Esta nota no te pertenece',
      );
      await expect(service.getDocumentById(1)).rejects.toThrow(
        'Esta nota es privada',
      );
    });

    it('throws when the note does not exist', async () => {
      mockRepo.findDocumentById.mockResolvedValue(null);

      await expect(service.getHeldDocument(99, OWNER)).rejects.toThrow(
        'Nota no encontrada',
      );
    });
  });

  // ─── content size guard (D5) ──────────────────────────────────────────────────

  describe('content size guard', () => {
    // 'ñ' is 2 bytes in UTF-8: 32768 of them is 65536 bytes but 32768 chars.
    const tooBig = 'ñ'.repeat(32768);
    const justFits = 'a'.repeat(65535);

    it('createDocument rejects content above 65535 bytes with 400', async () => {
      await expect(
        service.createDocument({ title: 'T', content: tooBig, type: 0 }),
      ).rejects.toThrow('La nota es demasiado grande');
      expect(mockRepo.createDocument).not.toHaveBeenCalled();
    });

    it('createDocument accepts content of exactly 65535 bytes', async () => {
      mockRepo.createDocument.mockResolvedValue({ insertId: 1 });
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);

      await service.createDocument({ title: 'T', content: justFits, type: 0 });

      expect(mockRepo.createDocument).toHaveBeenCalled();
    });

    it('updateDocument rejects oversize content and writes nothing', async () => {
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);

      await expect(
        service.updateDocument(1, OWNER, { content: tooBig }),
      ).rejects.toThrow('La nota es demasiado grande');
      expect(mockRepo.updateDocument).not.toHaveBeenCalled();
    });
  });

  // ─── getUserDocuments ─────────────────────────────────────────────────────────

  describe('getUserDocuments()', () => {
    it('returns user documents from repo', async () => {
      const docs = [mockDocument];
      mockRepo.findUserDocuments.mockResolvedValue(docs);

      await expect(service.getUserDocuments('user-uuid')).resolves.toEqual(
        docs,
      );
      expect(mockRepo.findUserDocuments).toHaveBeenCalledWith('user-uuid');
    });

    it('lists nothing for an owner with no notes', async () => {
      mockRepo.findUserDocuments.mockResolvedValue([]);

      await expect(service.getUserDocuments(OWNER)).resolves.toEqual([]);
    });
  });

  // ─── createDocument ───────────────────────────────────────────────────────────

  describe('createDocument()', () => {
    it('creates document and returns it by insertId', async () => {
      mockRepo.createDocument.mockResolvedValue({ insertId: 1 });
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);

      const result = await service.createDocument({
        title: 'Notes',
        content: 'Hello',
        type: 1,
      });

      expect(result).toMatchObject({ id: 1, title: 'Notes' });
      expect(result).not.toHaveProperty('publicToken');
      expect(mockRepo.createDocument).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Notes',
          content: 'Hello',
          type: 1,
          public: false,
        }),
      );
    });

    it('defaults public to false when not provided', async () => {
      mockRepo.createDocument.mockResolvedValue({ insertId: 1 });
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);

      await service.createDocument({ title: 'T', content: 'C', type: 2 });

      expect(mockRepo.createDocument).toHaveBeenCalledWith(
        expect.objectContaining({ public: false }),
      );
    });

    it('throws when title is missing', async () => {
      await expect(
        service.createDocument({ title: '', content: 'Hello', type: 1 }),
      ).rejects.toThrow('Título y contenido son obligatorios');
    });

    it('throws when content is missing', async () => {
      await expect(
        service.createDocument({ title: 'Notes', content: '', type: 1 }),
      ).rejects.toThrow('Título y contenido son obligatorios');
    });

    it('throws when type is not provided', async () => {
      await expect(
        service.createDocument({
          title: 'Notes',
          content: 'Hello',
          type: undefined as any,
        }),
      ).rejects.toThrow('El tipo de nota es obligatorio');
    });
  });

  // ─── updateDocument ───────────────────────────────────────────────────────────

  describe('updateDocument()', () => {
    it('updates existing document', async () => {
      mockRepo.findDocumentById.mockResolvedValueOnce(mockDocument);
      mockRepo.updateDocument.mockResolvedValue(true);
      mockRepo.findDocumentById.mockResolvedValueOnce({
        ...mockDocument,
        title: 'Updated',
      });

      const result = await service.updateDocument(1, OWNER, {
        title: 'Updated',
      });

      expect(result.title).toBe('Updated');
      expect(mockRepo.updateDocument).toHaveBeenCalledWith(
        1,
        { title: 'Updated' },
        { bumpRevision: true, expectedRevision: undefined },
      );
    });

    describe('automatic snapshot (D12)', () => {
      const MIN = 60_000;
      const save = (content: string) => {
        mockRepo.findDocumentById.mockResolvedValue(mockDocument);
        return service.updateDocument(1, OWNER, { content });
      };

      it('writes a version when the note has none yet', async () => {
        await save('<p>new text</p>');

        expect(mockRepo.insertVersion).toHaveBeenCalledWith({
          documentId: 1,
          label: null,
          content: '<p>new text</p>',
          authorUuid: OWNER,
          words: 2,
        });
      });

      it('writes one when the newest automatic version is over 10 minutes old', async () => {
        mockRepo.findLatestAutoVersion.mockResolvedValue({
          createdAt: new Date(Date.now() - 11 * MIN),
        });
        await save('<p>new text</p>');
        expect(mockRepo.insertVersion).toHaveBeenCalledTimes(1);
      });

      it('writes none when the newest automatic version is under 10 minutes old', async () => {
        mockRepo.findLatestAutoVersion.mockResolvedValue({
          createdAt: new Date(Date.now() - 9 * MIN),
        });
        await save('<p>new text</p>');
        expect(mockRepo.insertVersion).not.toHaveBeenCalled();
      });

      it('writes none when the content did not change', async () => {
        mockRepo.findDocumentById.mockResolvedValue(mockDocument);
        await service.updateDocument(1, OWNER, { content: 'Hello' });
        await service.updateDocument(1, OWNER, { title: 'Other' });
        expect(mockRepo.insertVersion).not.toHaveBeenCalled();
      });

      it('writes none when the save itself was refused as stale', async () => {
        mockRepo.updateDocument.mockResolvedValue(false);
        mockRepo.findDocumentById.mockResolvedValue(mockDocument);
        await expect(
          service.updateDocument(1, OWNER, {
            content: '<p>x</p>',
            baseRevision: 0,
          }),
        ).rejects.toThrow(ConflictException);
        expect(mockRepo.insertVersion).not.toHaveBeenCalled();
      });

      it('never fails the save when history cannot be written', async () => {
        mockRepo.insertVersion.mockRejectedValueOnce(new Error('db down'));
        await expect(save('<p>new text</p>')).resolves.toBeDefined();
      });
    });

    it('throws when document not found', async () => {
      mockRepo.findDocumentById.mockResolvedValue(null);

      await expect(
        service.updateDocument(99, OWNER, { title: 'X' }),
      ).rejects.toThrow('Nota no encontrada');
    });
  });

  // ─── deleteDocument ───────────────────────────────────────────────────────────

  describe('deleteDocument()', () => {
    it('soft-deletes existing document', async () => {
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);
      mockRepo.softDeleteDocument.mockResolvedValue(undefined);

      await expect(service.deleteDocument(1, OWNER)).resolves.toBeUndefined();
      expect(mockRepo.softDeleteDocument).toHaveBeenCalledWith(1);
    });

    it('throws when document not found', async () => {
      mockRepo.findDocumentById.mockResolvedValue(null);

      await expect(service.deleteDocument(99, OWNER)).rejects.toThrow(
        'Nota no encontrada',
      );
      expect(mockRepo.softDeleteDocument).not.toHaveBeenCalled();
    });
  });

  // ─── saveDocument ─────────────────────────────────────────────────────────────

  describe('saveDocument()', () => {
    it('creates new document when id is 0', async () => {
      mockRepo.createDocument.mockResolvedValue({ insertId: 5 });
      mockRepo.findDocumentById.mockResolvedValue({ ...mockDocument, id: 5 });

      const result = await service.saveDocument(0, OWNER, 'New', 'Body', 1);

      expect(result.success).toBe(true);
      expect(result.id).toBe(5);
    });

    it('updates existing document when id > 0', async () => {
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);
      mockRepo.updateDocument.mockResolvedValue(true);
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);

      const result = await service.saveDocument(1, OWNER, 'Notes', 'Hello', 1);

      expect(result.success).toBe(true);
      expect(result.id).toBe(1);
    });
  });

  // ─── ownership ────────────────────────────────────────────────────────────────

  describe('ownership', () => {
    it('refuses to update a document the caller does not hold', async () => {
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);
      mockRepo.findDocumentUserAssociation.mockResolvedValue(null);

      await expect(
        service.updateDocument(1, STRANGER, { title: 'pwned' }),
      ).rejects.toThrow('Esta nota no te pertenece');
      expect(mockRepo.updateDocument).not.toHaveBeenCalled();
    });

    it('refuses to purge a document the caller does not hold', async () => {
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);
      mockRepo.findDocumentUserAssociation.mockResolvedValue(null);

      await expect(service.purgeDocument(1, STRANGER)).rejects.toThrow(
        'Esta nota no te pertenece',
      );
      expect(mockRepo.deleteDocument).not.toHaveBeenCalled();
    });

    it('refuses a public document by id to a caller who does not hold it', async () => {
      mockRepo.findDocumentById.mockResolvedValue({
        ...mockDocument,
        public: true,
      });
      mockRepo.findDocumentUserAssociation.mockResolvedValue(null);

      await expect(service.getDocumentById(1, STRANGER)).rejects.toThrow(
        'Esta nota no te pertenece',
      );
    });

    it('refuses an anonymous read of a private document', async () => {
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);

      await expect(service.getDocumentById(1)).rejects.toThrow(
        'Esta nota es privada',
      );
    });
  });

  // ─── roles (RF-30, RF-32) ─────────────────────────────────────────────────────

  describe('role matrix', () => {
    beforeEach(() => {
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);
    });

    it('a viewer reads but every write is 403', async () => {
      holds('viewer');

      await expect(service.getDocumentById(1, OWNER)).resolves.toMatchObject({
        role: 'viewer',
        publicToken: null,
      });
      await expect(
        service.updateDocument(1, OWNER, { title: 'x' }),
      ).rejects.toThrow('No tienes permiso para editar esta nota');
      await expect(
        service.updateDocument(1, OWNER, { content: '<p>x</p>' }),
      ).rejects.toThrow(ForbiddenException);
      await expect(service.deleteDocument(1, OWNER)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockRepo.updateDocument).not.toHaveBeenCalled();
      expect(mockRepo.softDeleteDocument).not.toHaveBeenCalled();
    });

    it('an editor changes title and content only', async () => {
      holds('editor');

      await expect(
        service.updateDocument(1, OWNER, { title: 'T', content: '<p>c</p>' }),
      ).resolves.toMatchObject({ role: 'editor', publicToken: null });
      for (const field of [
        { folderId: 3 },
        { pinned: true },
        { public: true },
        { type: 2 },
      ]) {
        await expect(service.updateDocument(1, OWNER, field)).rejects.toThrow(
          'Solo el propietario puede hacer esto',
        );
      }
      expect(mockRepo.updateDocument).toHaveBeenCalledTimes(1);
    });

    it('an editor cannot delete, restore, purge, share, unshare or set roles', async () => {
      holds('editor');

      await expect(service.deleteDocument(1, OWNER)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(service.restoreDocument(1, OWNER)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(service.purgeDocument(1, OWNER)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(
        service.shareWith(1, OWNER, SHAREE, 'viewer'),
      ).rejects.toThrow(ForbiddenException);
      await expect(service.unshare(1, OWNER, SHAREE)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(
        service.setHolderRole(1, OWNER, SHAREE, 'editor'),
      ).rejects.toThrow(ForbiddenException);
      await expect(service.enablePublicLink(1, OWNER)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(service.disablePublicLink(1, OWNER)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockRepo.softDeleteDocument).not.toHaveBeenCalled();
      expect(mockRepo.deleteDocument).not.toHaveBeenCalled();
      expect(mockRepo.addDocumentToUser).not.toHaveBeenCalled();
      expect(mockRepo.removeDocumentFromUser).not.toHaveBeenCalled();
      expect(mockRepo.setPublicToken).not.toHaveBeenCalled();
    });

    it('the owner may change every field', async () => {
      holds('owner');

      await expect(
        service.updateDocument(1, OWNER, {
          folderId: 3,
          pinned: true,
          public: true,
          type: 2,
        }),
      ).resolves.toMatchObject({ role: 'owner' });
      expect(mockRepo.updateDocument).toHaveBeenCalledWith(
        1,
        { folderId: 3, pinned: true, public: true, type: 2 },
        { bumpRevision: false, expectedRevision: undefined },
      );
    });

    it('only the owner is handed the public token', async () => {
      mockRepo.findDocumentById.mockResolvedValue({
        ...mockDocument,
        publicToken: 'tok',
      });
      holds('owner');
      await expect(service.getDocumentById(1, OWNER)).resolves.toMatchObject({
        publicToken: 'tok',
      });
      holds('editor');
      await expect(service.getDocumentById(1, OWNER)).resolves.toMatchObject({
        publicToken: null,
      });
    });

    it('saveDocument by an editor does not write the note type', async () => {
      holds('editor');

      await service.saveDocument(1, OWNER, 'T', '<p>c</p>', 9);

      expect(mockRepo.updateDocument).toHaveBeenCalledWith(
        1,
        { title: 'T', content: '<p>c</p>' },
        { bumpRevision: true, expectedRevision: undefined },
      );
    });
  });

  // ─── stale saves (RF-35) ──────────────────────────────────────────────────────

  describe('baseRevision', () => {
    it('passes the base revision to the guarded UPDATE', async () => {
      mockRepo.findDocumentById.mockResolvedValue({
        ...mockDocument,
        revision: 4,
      });

      await service.updateDocument(1, OWNER, {
        content: '<p>c</p>',
        baseRevision: 4,
      });

      expect(mockRepo.updateDocument).toHaveBeenCalledWith(
        1,
        { content: '<p>c</p>' },
        { bumpRevision: true, expectedRevision: 4 },
      );
    });

    it('answers 409 when the copy is stale', async () => {
      mockRepo.findDocumentById.mockResolvedValue({
        ...mockDocument,
        revision: 7,
      });
      mockRepo.updateDocument.mockResolvedValue(false);

      const error = await service
        .updateDocument(1, OWNER, { content: '<p>c</p>', baseRevision: 3 })
        .catch((e) => e);

      expect(error).toBeInstanceOf(ConflictException);
      expect(error.getStatus()).toBe(409);
    });

    it('ignores baseRevision when only owner fields change', async () => {
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);

      await service.updateDocument(1, OWNER, { pinned: true, baseRevision: 1 });

      expect(mockRepo.updateDocument).toHaveBeenCalledWith(
        1,
        { pinned: true },
        { bumpRevision: false, expectedRevision: undefined },
      );
    });
  });

  // ─── sharing (RF-31) ──────────────────────────────────────────────────────────

  describe('sharing', () => {
    beforeEach(() => {
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);
      mockRepo.findPlayerName.mockResolvedValue('Sharee');
    });

    it('the owner adds a player as viewer', async () => {
      mockRepo.findDocumentUserAssociation
        .mockResolvedValueOnce({ documentId: 1, uuid: OWNER, role: 'owner' })
        .mockResolvedValueOnce(null);

      await service.shareWith(1, OWNER, SHAREE, 'viewer');

      expect(mockRepo.addDocumentToUser).toHaveBeenCalledWith(
        1,
        SHAREE,
        'viewer',
      );
    });

    it('sharing with someone who already has access changes their role', async () => {
      mockRepo.findDocumentUserAssociation
        .mockResolvedValueOnce({ documentId: 1, uuid: OWNER, role: 'owner' })
        .mockResolvedValueOnce({ documentId: 1, uuid: SHAREE, role: 'viewer' });

      await service.shareWith(1, OWNER, SHAREE, 'editor');

      expect(mockRepo.setHolderRole).toHaveBeenCalledWith(1, SHAREE, 'editor');
      expect(mockRepo.addDocumentToUser).not.toHaveBeenCalled();
    });

    it('refuses to share with an unknown player or with yourself', async () => {
      mockRepo.findPlayerName.mockResolvedValue(null);
      await expect(
        service.shareWith(1, OWNER, SHAREE, 'viewer'),
      ).rejects.toThrow('Jugador no encontrado');
      await expect(
        service.shareWith(1, OWNER, OWNER, 'viewer'),
      ).rejects.toThrow(BadRequestException);
      expect(mockRepo.addDocumentToUser).not.toHaveBeenCalled();
    });

    it('never removes or demotes the owner row', async () => {
      mockRepo.findDocumentUserAssociation.mockImplementation(
        async (_id: number, uuid: string) => ({
          documentId: 1,
          uuid,
          role: 'owner',
        }),
      );

      await expect(service.unshare(1, OWNER, SHAREE)).rejects.toThrow(
        'No se puede quitar al propietario',
      );
      await expect(
        service.setHolderRole(1, OWNER, SHAREE, 'viewer'),
      ).rejects.toThrow('No se puede cambiar al propietario');
      expect(mockRepo.removeDocumentFromUser).not.toHaveBeenCalled();
      expect(mockRepo.setHolderRole).not.toHaveBeenCalled();
    });

    it('unshare revokes the sharee and frees a turn they held', async () => {
      mockRepo.findDocumentUserAssociation
        .mockResolvedValueOnce({ documentId: 1, uuid: OWNER, role: 'owner' })
        .mockResolvedValueOnce({ documentId: 1, uuid: SHAREE, role: 'editor' });

      await service.unshare(1, OWNER, SHAREE);

      expect(mockRepo.releaseTurn).toHaveBeenCalledWith(1, SHAREE);
      expect(mockRepo.removeDocumentFromUser).toHaveBeenCalledWith(1, SHAREE);
    });

    it('a sharee leaves by dropping only their own row; the owner cannot', async () => {
      holds('viewer', SHAREE);
      await service.leave(1, SHAREE);
      expect(mockRepo.removeDocumentFromUser).toHaveBeenCalledWith(1, SHAREE);

      mockRepo.removeDocumentFromUser.mockClear();
      holds('owner');
      await expect(service.leave(1, OWNER)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockRepo.removeDocumentFromUser).not.toHaveBeenCalled();
    });

    it('any holder lists the people with access', async () => {
      holds('viewer');
      mockRepo.findHolders.mockResolvedValue([
        { uuid: OWNER, name: 'Owner', role: 'owner' },
      ]);

      await expect(service.getHolders(1, OWNER)).resolves.toHaveLength(1);

      mockRepo.findDocumentUserAssociation.mockResolvedValue(null);
      await expect(service.getHolders(1, STRANGER)).rejects.toThrow(
        'Esta nota no te pertenece',
      );
    });
  });

  // ─── public link (RF-34) ──────────────────────────────────────────────────────

  describe('public link', () => {
    it('enable creates a 43-char base64url token once and keeps it', async () => {
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);

      const first = await service.enablePublicLink(1, OWNER);

      expect(first.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(mockRepo.setPublicToken).toHaveBeenCalledWith(1, first.token);

      mockRepo.setPublicToken.mockClear();
      mockRepo.findDocumentById.mockResolvedValue({
        ...mockDocument,
        publicToken: first.token,
      });
      await expect(service.enablePublicLink(1, OWNER)).resolves.toEqual(first);
      expect(mockRepo.setPublicToken).not.toHaveBeenCalled();
    });

    it('disable nulls the token', async () => {
      mockRepo.findDocumentById.mockResolvedValue(mockDocument);

      await service.disablePublicLink(1, OWNER);

      expect(mockRepo.setPublicToken).toHaveBeenCalledWith(1, null);
    });

    it('a live token resolves; an unknown or revoked one is 404', async () => {
      const note = {
        title: 'T',
        content: '<p>c</p>',
        updatedAt: new Date(),
        ownerName: 'Owner',
      };
      mockRepo.findLiveDocumentByPublicToken.mockResolvedValueOnce(note);
      await expect(service.getPublicByToken('tok')).resolves.toEqual(note);

      mockRepo.findLiveDocumentByPublicToken.mockResolvedValueOnce(null);
      await expect(service.getPublicByToken('gone')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.getPublicByToken('')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
