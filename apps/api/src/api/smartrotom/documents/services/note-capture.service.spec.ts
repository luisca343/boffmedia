import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { NoteCaptureService, titleFromCapture } from './note-capture.service';

const UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
const OTHER = '11111111-2222-3333-4444-555555555555';

type Row = {
  id: number;
  uuid: string;
  text: string;
  source: 'web' | 'juego';
  x: number | null;
  y: number | null;
  z: number | null;
  dimension: string | null;
};

const setup = () => {
  const rows: Row[] = [];
  let next = 1;
  const view = (r: Row) => ({
    id: r.id,
    text: r.text,
    source: r.source,
    x: r.x,
    y: r.y,
    z: r.z,
    dimension: r.dimension,
    createdAt: new Date(0),
  });
  const repo = {
    findByUser: jest.fn(async (uuid: string) =>
      rows.filter((r) => r.uuid === uuid).map(view),
    ),
    findOwned: jest.fn(async (id: number, uuid: string) => {
      const r = rows.find((x) => x.id === id && x.uuid === uuid);
      return r ? view(r) : null;
    }),
    create: jest.fn(async (d: Omit<Row, 'id'>) => {
      rows.push({ id: next, ...d });
      return { insertId: next++ };
    }),
    delete: jest.fn(async (id: number, uuid: string) => {
      const i = rows.findIndex((x) => x.id === id && x.uuid === uuid);
      if (i >= 0) rows.splice(i, 1);
      return i >= 0 ? 1 : 0;
    }),
  };
  const documentService = {
    createDocument: jest.fn(async () => ({ id: 31 })),
    getDocumentById: jest.fn(async () => ({
      id: 12,
      content: '<p>antes</p>',
      revision: 4,
      deletedAt: null,
      role: 'editor',
    })),
    updateDocument: jest.fn(async () => ({})),
  };
  const noteService = {
    addNoteToUser: jest.fn(async () => ({ success: true })),
  };
  const service = new NoteCaptureService(
    repo as any,
    documentService as any,
    noteService as any,
  );
  return { service, repo, documentService, noteService, rows };
};

describe('titleFromCapture', () => {
  it('uses the first non-empty line, collapsed and capped', () => {
    expect(titleFromCapture('\n  Hola   mundo \nsegunda')).toBe('Hola mundo');
    const t = titleFromCapture('a'.repeat(200));
    expect(t.length).toBe(80);
    expect(t.endsWith('…')).toBe(true);
  });
});

describe('NoteCaptureService', () => {
  it('creates a web capture for the caller and drops any place', async () => {
    const { service, repo } = setup();
    const c = await service.create(UUID, {
      text: '  una idea  ',
      x: 1,
      y: 2,
      z: 3,
      dimension: 'minecraft:overworld',
    });
    expect(c.text).toBe('una idea');
    expect(repo.create).toHaveBeenCalledWith({
      uuid: UUID,
      text: 'una idea',
      source: 'web',
      x: null,
      y: null,
      z: null,
      dimension: null,
    });
  });

  it('keeps the place of an in-game capture; partial coordinates are 400', async () => {
    const { service, repo } = setup();
    await service.create(UUID, {
      text: 'base',
      source: 'juego',
      x: 10,
      y: 64,
      z: -5,
      dimension: 'minecraft:the_nether',
    });
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ x: 10, y: 64, z: -5 }),
    );
    await expect(
      service.create(UUID, { text: 'x', source: 'juego', x: 1, y: 2 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects blank text', async () => {
    const { service, repo } = setup();
    await expect(service.create(UUID, { text: '   ' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('lists and deletes only the caller own; foreign id is 404', async () => {
    const { service } = setup();
    const c = await service.create(UUID, { text: 'mia' });
    expect(await service.list(OTHER)).toEqual([]);
    await expect(service.remove(c.id, OTHER)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(await service.remove(c.id, UUID)).toEqual({ success: true });
    await expect(service.remove(c.id, UUID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('convert creates an owned note with escaped text and location, then removes the capture', async () => {
    const { service, documentService, noteService, rows } = setup();
    const c = await service.create(UUID, {
      text: 'Idea <b>x</b>\nlinea 2',
      source: 'juego',
      x: 1,
      y: 2,
      z: 3,
      dimension: 'minecraft:overworld',
    });
    const res = await service.convertToNote(c.id, UUID);
    expect(res).toEqual({ id: 31, success: true });
    const arg = (documentService.createDocument.mock.calls[0] as any[])[0];
    expect(arg.title).toBe('Idea <b>x</b>');
    expect(arg.content).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(arg.content).not.toContain('<b>');
    expect(arg.content).toContain('<br>');
    expect(arg.content).toContain('Ubicación: 1, 2, 3 (minecraft:overworld)');
    expect(noteService.addNoteToUser).toHaveBeenCalledWith(31, UUID, 'owner');
    expect(rows).toHaveLength(0);
  });

  it('convert of a foreign capture is 404 and writes nothing', async () => {
    const { service, documentService } = setup();
    const c = await service.create(UUID, { text: 'mia' });
    await expect(service.convertToNote(c.id, OTHER)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(documentService.createDocument).not.toHaveBeenCalled();
  });

  it('convert failing leaves the capture in place', async () => {
    const { service, documentService, rows } = setup();
    const c = await service.create(UUID, { text: 'mia' });
    documentService.createDocument.mockRejectedValueOnce(new Error('db down'));
    await expect(service.convertToNote(c.id, UUID)).rejects.toThrow('db down');
    expect(rows).toHaveLength(1);
  });

  it('append saves through updateDocument with the read revision, then removes the capture', async () => {
    const { service, documentService, rows } = setup();
    const c = await service.create(UUID, { text: 'a & b' });
    const res = await service.appendToNote(c.id, UUID, 12);
    expect(res).toEqual({ documentId: 12, success: true });
    expect(documentService.updateDocument).toHaveBeenCalledWith(12, UUID, {
      content: '<p>antes</p><p>a &amp; b</p>',
      baseRevision: 4,
    });
    expect(rows).toHaveLength(0);
  });

  it('append refused (viewer 403, stale 409, trashed 404) keeps the capture', async () => {
    const { service, documentService, rows } = setup();
    const c = await service.create(UUID, { text: 'x' });

    documentService.updateDocument.mockRejectedValueOnce(
      new ForbiddenException('No tienes permiso para editar esta nota'),
    );
    await expect(service.appendToNote(c.id, UUID, 12)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    documentService.updateDocument.mockRejectedValueOnce(
      new ConflictException('stale'),
    );
    await expect(service.appendToNote(c.id, UUID, 12)).rejects.toBeInstanceOf(
      ConflictException,
    );

    documentService.getDocumentById.mockResolvedValueOnce({
      id: 12,
      content: '',
      revision: 1,
      deletedAt: new Date(),
      role: 'owner',
    } as any);
    await expect(service.appendToNote(c.id, UUID, 12)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(rows).toHaveLength(1);
  });

  it('append of a foreign capture is 404 before touching the note', async () => {
    const { service, documentService } = setup();
    const c = await service.create(UUID, { text: 'x' });
    await expect(service.appendToNote(c.id, OTHER, 12)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(documentService.getDocumentById).not.toHaveBeenCalled();
  });
});
