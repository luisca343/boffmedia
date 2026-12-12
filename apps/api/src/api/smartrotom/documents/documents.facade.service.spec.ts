import { ForbiddenException } from '@nestjs/common';
import { DocumentsFacadeService } from './documents.facade.service';

// restoreVersion: the caller must hold the note BEFORE any snapshot or write.
describe('DocumentsFacadeService.restoreVersion (SEC1)', () => {
  const UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';

  const build = () => {
    const documentService = {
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
      noteOrganizationService as any,
      {} as any,
    );
    return { facade, documentService, noteOrganizationService };
  };

  it('refuses a non-holder before any snapshot or write', async () => {
    const { facade, documentService, noteOrganizationService } = build();
    documentService.getHeldDocument.mockRejectedValue(
      new ForbiddenException('Esta nota no te pertenece'),
    );
    const snapshot = jest.spyOn(facade, 'snapshotVersion');

    await expect(facade.restoreVersion(3, UUID)).rejects.toThrow(
      ForbiddenException,
    );

    expect(documentService.getHeldDocument).toHaveBeenCalledWith(7, UUID);
    expect(snapshot).not.toHaveBeenCalled();
    expect(noteOrganizationService.createVersion).not.toHaveBeenCalled();
    expect(documentService.updateDocument).not.toHaveBeenCalled();
  });

  it('a holder gets the snapshot and then the restore', async () => {
    const { facade, documentService } = build();
    documentService.getHeldDocument.mockResolvedValue({ id: 7 });
    const snapshot = jest
      .spyOn(facade, 'snapshotVersion')
      .mockResolvedValue(undefined as any);
    documentService.updateDocument.mockResolvedValue({ id: 7 });

    await facade.restoreVersion(3, UUID);

    expect(snapshot).toHaveBeenCalledWith(7, 'Antes de restaurar');
    expect(documentService.updateDocument).toHaveBeenCalledWith(7, UUID, {
      content: '<p>old</p>',
    });
  });
});
