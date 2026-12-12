import { ForbiddenException } from '@nestjs/common';
import { DocumentsFacadeService } from './documents.facade.service';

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
    const { facade, documentService } = build();
    documentService.assertRole.mockResolvedValue('editor');
    const snapshot = jest
      .spyOn(facade, 'snapshotVersion')
      .mockResolvedValue(undefined as any);
    documentService.updateDocument.mockResolvedValue({ id: 7 });

    await facade.restoreVersion(3, UUID);

    expect(snapshot).toHaveBeenCalledWith(7, 'Antes de restaurar', UUID);
    expect(documentService.updateDocument).toHaveBeenCalledWith(7, UUID, {
      content: '<p>old</p>',
    });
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
