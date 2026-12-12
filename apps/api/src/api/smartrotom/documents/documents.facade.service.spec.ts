import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { DocumentsFacadeService } from './documents.facade.service';
import { DocumentService } from './services/document.service';

// restoreVersion: the caller must be an editor of the note BEFORE any snapshot or write.
describe('DocumentsFacadeService.restoreVersion (SEC1)', () => {
  const UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';

  const build = () => {
    const documentService = {
      assertRole: jest.fn(),
      getHeldDocument: jest.fn(),
      getDocumentById: jest.fn(),
      updateDocument: jest.fn(),
    };
    const noteOrganizationService = {
      getVersion: jest.fn().mockResolvedValue({
        id: 3,
        documentId: 7,
        content: '<p>old</p>',
      }),
      createVersion: jest.fn(),
    };
    const logger = { log: jest.fn(), error: jest.fn(), warn: jest.fn() };
    const facade = new DocumentsFacadeService(
      logger as any,
      documentService as any,
      {} as any,
      {} as any,
      noteOrganizationService as any,
      {} as any,
      {} as any,
      {} as any,
    );
    return { facade, documentService, noteOrganizationService };
  };

  it('refuses a non-holder before any snapshot or write', async () => {
    const { facade, documentService, noteOrganizationService } = build();
    documentService.assertRole.mockRejectedValue(
      new ForbiddenException('Esta nota no te pertenece'),
    );
    const snapshot = jest.spyOn(facade, 'snapshotVersion');

    await expect(facade.restoreVersion(3, UUID)).rejects.toThrow(
      ForbiddenException,
    );

    expect(documentService.assertRole).toHaveBeenCalledWith(7, UUID, 'editor');
    expect(snapshot).not.toHaveBeenCalled();
    expect(noteOrganizationService.createVersion).not.toHaveBeenCalled();
    expect(documentService.updateDocument).not.toHaveBeenCalled();
  });

  it('a holder gets the snapshot and then the restore', async () => {
    const { facade, documentService, noteOrganizationService } = build();
    documentService.assertRole.mockResolvedValue('editor');
    documentService.getHeldDocument.mockResolvedValue({
      id: 7,
      content: '<p>current</p>',
    });
    documentService.updateDocument.mockResolvedValue({ id: 7 });

    await facade.restoreVersion(3, UUID);

    expect(documentService.assertRole).toHaveBeenCalledWith(7, UUID, 'editor');
    expect(noteOrganizationService.createVersion).toHaveBeenCalledWith(
      expect.objectContaining({
        documentId: 7,
        label: ':before-restore',
        authorUuid: UUID,
      }),
    );
    expect(documentService.updateDocument).toHaveBeenCalledWith(7, UUID, {
      content: '<p>old</p>',
    });
  });
});

// snapshotVersion on a PRIVATE note, over the real DocumentService: the role is
// proved against the requester, never read anonymously.
describe('DocumentsFacadeService.snapshotVersion (private note)', () => {
  const OWNER = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
  const STRANGER = '11111111-2222-3333-4444-555555555555';
  const VIEWER = '99999999-8888-7777-6666-555555555555';

  const build = () => {
    const row = {
      id: 7,
      title: 'Privada',
      content: '<p>secreto</p>',
      type: 0,
      public: false,
      pinned: false,
      folderId: null,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      revision: 0,
      publicToken: null,
      turnUuid: null,
      turnExpiresAt: null,
    };
    const roles: Record<string, string> = {
      [OWNER]: 'owner',
      [VIEWER]: 'viewer',
    };
    const repo = {
      findDocumentById: jest.fn().mockResolvedValue(row),
      findDocumentUserAssociation: jest.fn(
        async (documentId: number, uuid: string) =>
          roles[uuid] ? { documentId, uuid, role: roles[uuid] } : null,
      ),
    };
    const noteOrganizationService = {
      createVersion: jest.fn().mockResolvedValue({ id: 1 }),
    };
    const logger = { log: jest.fn(), error: jest.fn(), warn: jest.fn() };
    const facade = new DocumentsFacadeService(
      logger as any,
      new DocumentService(repo as any),
      {} as any,
      {} as any,
      noteOrganizationService as any,
      {} as any,
      {} as any,
      {} as any,
    );
    return { facade, noteOrganizationService };
  };

  it('refuses a stranger and copies nothing', async () => {
    const { facade, noteOrganizationService } = build();
    await expect(facade.snapshotVersion(7, 'mia', STRANGER)).rejects.toThrow(
      ForbiddenException,
    );
    expect(noteOrganizationService.createVersion).not.toHaveBeenCalled();
  });

  it("refuses a viewer: history is the editor's", async () => {
    const { facade, noteOrganizationService } = build();
    await expect(facade.snapshotVersion(7, 'mia', VIEWER)).rejects.toThrow(
      ForbiddenException,
    );
    expect(noteOrganizationService.createVersion).not.toHaveBeenCalled();
  });

  it('lets the owner snapshot the note content under a name', async () => {
    const { facade, noteOrganizationService } = build();
    await facade.snapshotVersion(7, '  Antes del torneo ', OWNER);
    expect(noteOrganizationService.createVersion).toHaveBeenCalledWith({
      documentId: 7,
      content: '<p>secreto</p>',
      label: 'Antes del torneo',
      authorUuid: OWNER,
    });
  });

  it('requires a name and reserves the safety-copy sentinel', async () => {
    const { facade, noteOrganizationService } = build();
    await expect(facade.snapshotVersion(7, '  ', OWNER)).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      facade.snapshotVersion(7, ':before-restore', OWNER),
    ).rejects.toThrow(BadRequestException);
    expect(noteOrganizationService.createVersion).not.toHaveBeenCalled();
  });
});

// Link index and search: rows come only from the caller-scoped service calls.
describe('DocumentsFacadeService link index and search', () => {
  const UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
  const build = () => {
    const documentService = {
      getLinkSources: jest.fn(),
      searchNotes: jest.fn(),
    };
    const logger = { log: jest.fn(), error: jest.fn(), warn: jest.fn() };
    const facade = new DocumentsFacadeService(
      logger as any,
      documentService as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );
    return { facade, documentService };
  };

  it('getLinkIndex maps held notes to links and snippet', async () => {
    const { facade, documentService } = build();
    documentService.getLinkSources.mockResolvedValue([
      {
        id: 1,
        title: 'A',
        content: '<p>Ver <a class="wikilink" data-title="B">B</a></p>',
      },
    ]);
    const out = await facade.getLinkIndex(UUID);
    expect(documentService.getLinkSources).toHaveBeenCalledWith(UUID);
    expect(out).toEqual([{ id: 1, links: ['B'], snippet: 'Ver B' }]);
  });

  it('searchNotes returns a marked window per hit', async () => {
    const { facade, documentService } = build();
    documentService.searchNotes.mockResolvedValue([
      { id: 2, title: 'T', content: '<p>una poción rara</p>' },
    ]);
    const out = await facade.searchNotes(UUID, 'rara');
    expect(documentService.searchNotes).toHaveBeenCalledWith(UUID, 'rara');
    expect(out[0]).toMatchObject({ id: 2, title: 'T', matchLength: 4 });
    expect(out[0].snippet.substr(out[0].matchStart, 4)).toBe('rara');
  });
});

describe('DocumentsFacadeService.getTrashRetentionDays', () => {
  const facade = new DocumentsFacadeService(
    { log: jest.fn(), error: jest.fn(), warn: jest.fn() } as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
  );

  it('reads RETENTION_NOTE_TRASH_DAYS from the env', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { env } = require('@/config/env');
    const prev = env.RETENTION_NOTE_TRASH_DAYS;
    env.RETENTION_NOTE_TRASH_DAYS = 14;
    expect(facade.getTrashRetentionDays()).toBe(14);
    env.RETENTION_NOTE_TRASH_DAYS = 0;
    expect(facade.getTrashRetentionDays()).toBe(0);
    env.RETENTION_NOTE_TRASH_DAYS = prev;
  });
});
