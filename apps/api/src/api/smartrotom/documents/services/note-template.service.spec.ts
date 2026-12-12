import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { NoteTemplateService } from './note-template.service';

const UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
const OTHER = '11111111-2222-3333-4444-555555555555';

type Row = { id: number; uuid: string; name: string; content: string };

const setup = (noteContent = '<p>Hola</p>') => {
  const rows: Row[] = [];
  let next = 1;
  const view = (r: Row) => ({
    id: r.id,
    name: r.name,
    content: r.content,
    createdAt: new Date(0),
    updatedAt: new Date(0),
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
    rename: jest.fn(async (id: number, uuid: string, name: string) => {
      const r = rows.find((x) => x.id === id && x.uuid === uuid);
      if (r) r.name = name;
      return r ? 1 : 0;
    }),
    delete: jest.fn(async (id: number, uuid: string) => {
      const i = rows.findIndex((x) => x.id === id && x.uuid === uuid);
      if (i >= 0) rows.splice(i, 1);
      return i >= 0 ? 1 : 0;
    }),
  };
  const documentService = {
    getHeldDocument: jest.fn(async (_id: number, uuid: string) => {
      if (uuid !== UUID) throw new ForbiddenException('No tienes acceso');
      return { id: 5, content: noteContent };
    }),
  };
  const service = new NoteTemplateService(repo as any, documentService as any);
  return { service, repo, documentService, rows };
};

describe('NoteTemplateService', () => {
  it('creates a template from a held note, sanitised, for the caller', async () => {
    const { service, repo } = setup(
      '<p>Hola</p><script>alert(1)</script><p onclick="x()">b</p>',
    );
    const t = await service.createFromNote(UUID, 5, '  Reunion  ');
    expect(t.name).toBe('Reunion');
    expect(t.content).not.toContain('<script');
    expect(t.content).not.toContain('onclick');
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ uuid: UUID, name: 'Reunion' }),
    );
  });

  it('refuses a note the caller does not hold and writes nothing', async () => {
    const { service, repo } = setup();
    await expect(service.createFromNote(OTHER, 5, 'x')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('rejects a blank name, an empty note and an oversize note', async () => {
    await expect(
      setup().service.createFromNote(UUID, 5, '   '),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      setup('').service.createFromNote(UUID, 5, 'x'),
    ).rejects.toBeInstanceOf(BadRequestException);
    const big = `<p>${'a'.repeat(70000)}</p>`;
    await expect(
      setup(big).service.createFromNote(UUID, 5, 'x'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('lists only the caller own templates', async () => {
    const { service, rows } = setup();
    await service.createFromNote(UUID, 5, 'mia');
    rows.push({ id: 99, uuid: OTHER, name: 'ajena', content: '<p>x</p>' });
    const list = await service.list(UUID);
    expect(list.map((t) => t.name)).toEqual(['mia']);
  });

  it('renames and deletes own templates, 404 for someone else', async () => {
    const { service } = setup();
    const t = await service.createFromNote(UUID, 5, 'a');
    expect((await service.rename(t.id, UUID, ' b ')).name).toBe('b');
    await expect(service.rename(t.id, OTHER, 'c')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.remove(t.id, OTHER)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.remove(t.id, UUID)).resolves.toEqual({
      success: true,
    });
    await expect(service.remove(t.id, UUID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects a blank rename', async () => {
    const { service } = setup();
    const t = await service.createFromNote(UUID, 5, 'a');
    await expect(service.rename(t.id, UUID, ' ')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
