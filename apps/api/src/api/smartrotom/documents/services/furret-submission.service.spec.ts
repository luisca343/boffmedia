import { Test, TestingModule } from '@nestjs/testing';
import { ConflictError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { FURRET_REPOSITORY_TOKEN } from '../repositories/interfaces/documents.repository.token';
import { FurretSubmissionRow } from '../repositories/interfaces/furret.repository.interface';
import { FurretPhotoStorageService } from './furret-photo-storage.service';
import { FurretSubmissionService } from './furret-submission.service';

const UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
const OTHER = '11111111-2222-3333-4444-555555555555';
const FILE = { buffer: Buffer.from('img'), mimetype: 'image/jpeg' };

const row = (over: Partial<FurretSubmissionRow> = {}): FurretSubmissionRow => ({
  id: 1,
  issue: 5,
  kind: 'foto',
  userUuid: UUID,
  username: 'Steve',
  imageUrl: '/uploads/furret/1.jpg',
  text: 'caption',
  reply: null,
  status: 'pending',
  createdAt: new Date('2026-12-01T10:00:00Z'),
  ...over,
});

const ops = {
  countVotes: jest.fn(),
  upsertIssue: jest.fn(),
  upsertVote: jest.fn(),
  countSubmissions: jest.fn(),
  findSubmission: jest.fn(),
  insertSubmission: jest.fn(),
  updateSubmission: jest.fn(),
  demoteWinners: jest.fn(),
};

const repo = {
  findLatestPublishedIssue: jest.fn(),
  findSubmission: jest.fn(),
  listSubmissions: jest.fn(),
  listShowcase: jest.fn(),
  withIssueLock: jest.fn(),
};

const storage = {
  inspect: jest.fn(),
  save: jest.fn(),
  remove: jest.fn(),
};

describe('FurretSubmissionService', () => {
  let service: FurretSubmissionService;

  beforeEach(async () => {
    jest.resetAllMocks();
    repo.withIssueLock.mockImplementation((_issue, _opts, work) =>
      work(null, ops),
    );
    repo.findLatestPublishedIssue.mockResolvedValue(5);
    storage.inspect.mockReturnValue({ ok: true, extension: '.jpg' });
    storage.save.mockResolvedValue('/uploads/furret/9.jpg');
    ops.countSubmissions.mockResolvedValue(0);
    ops.insertSubmission.mockResolvedValue(9);
    ops.findSubmission.mockImplementation(async (id: number) =>
      row({ id, imageUrl: '/uploads/furret/9.jpg' }),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FurretSubmissionService,
        { provide: FURRET_REPOSITORY_TOKEN, useValue: repo },
        { provide: FurretPhotoStorageService, useValue: storage },
      ],
    }).compile();
    service = module.get(FurretSubmissionService);
  });

  describe('submit()', () => {
    it('stores a photo under the lock: row, file named by id, then the url', async () => {
      const out = await service.submit(UUID, {
        kind: 'foto',
        text: ' El faro ',
        file: FILE,
      });

      expect(out.kind).toBe('ok');
      expect(repo.withIssueLock).toHaveBeenCalledWith(
        5,
        { create: true },
        expect.any(Function),
      );
      expect(ops.insertSubmission).toHaveBeenCalledWith({
        kind: 'foto',
        userUuid: UUID,
        text: 'El faro',
      });
      expect(storage.save).toHaveBeenCalledWith(9, '.jpg', FILE.buffer);
      expect(ops.updateSubmission).toHaveBeenCalledWith(9, {
        imageUrl: '/uploads/furret/9.jpg',
      });
    });

    it('stores a letter without touching the disk', async () => {
      const out = await service.submit(UUID, { kind: 'carta', text: 'Hola' });
      expect(out.kind).toBe('ok');
      expect(storage.save).not.toHaveBeenCalled();
    });

    it('409 FURRET_SUBMISSION_QUOTA when the player holds one; nothing inserted (SC-79)', async () => {
      ops.countSubmissions.mockResolvedValue(1);
      await expect(
        service.submit(UUID, { kind: 'foto', file: FILE }),
      ).rejects.toMatchObject({
        code: ApiErrorCode.FURRET_SUBMISSION_QUOTA,
        statusCode: 409,
      });
      expect(ops.insertSubmission).not.toHaveBeenCalled();
      expect(storage.save).not.toHaveBeenCalled();
    });

    it('counts only pending/finalist/winner/published: a dropped one frees the slot', async () => {
      await service.submit(UUID, { kind: 'carta', text: 'Hola' });
      const [kind, statuses, filter] = ops.countSubmissions.mock.calls[0];
      expect(kind).toBe('carta');
      expect(statuses).toEqual(['pending', 'finalist', 'winner', 'published']);
      expect(statuses).not.toContain('dropped');
      expect(filter).toEqual({ userUuid: UUID });
    });

    it('rejects a photo without an image, a long caption, an empty or long letter, a letter with an image', async () => {
      const bad = async (r: Parameters<typeof service.submit>[1]) =>
        (await service.submit(UUID, r)).kind;
      expect(await bad({ kind: 'foto' })).toBe('invalid');
      expect(
        await bad({ kind: 'foto', file: FILE, text: 'x'.repeat(121) }),
      ).toBe('invalid');
      expect(await bad({ kind: 'carta', text: '   ' })).toBe('invalid');
      expect(await bad({ kind: 'carta', text: 'x'.repeat(301) })).toBe(
        'invalid',
      );
      expect(await bad({ kind: 'carta', text: 'hi', file: FILE })).toBe(
        'invalid',
      );
      expect(repo.withIssueLock).not.toHaveBeenCalled();
    });

    it('rejects a file the storage refuses before any lock or write (SC-80)', async () => {
      storage.inspect.mockReturnValue({ ok: false, reason: 'not an image' });
      const out = await service.submit(UUID, { kind: 'foto', file: FILE });
      expect(out).toEqual({ kind: 'invalid', reason: 'not an image' });
      expect(repo.withIssueLock).not.toHaveBeenCalled();
      expect(storage.save).not.toHaveBeenCalled();
    });

    it('no_issue when nothing is published yet', async () => {
      repo.findLatestPublishedIssue.mockResolvedValue(null);
      expect(
        await service.submit(UUID, { kind: 'carta', text: 'Hola' }),
      ).toEqual({ kind: 'no_issue' });
    });

    it('a failed write rolls the row back (error propagates) and clears the file', async () => {
      storage.save.mockRejectedValue(new Error('disk full'));
      await expect(
        service.submit(UUID, { kind: 'foto', file: FILE }),
      ).rejects.toThrow('disk full');
      expect(storage.remove).toHaveBeenCalledWith(9, '.jpg');
    });
  });

  describe('update()', () => {
    const lock = (current: FurretSubmissionRow | null) => {
      repo.findSubmission.mockResolvedValue(current);
      ops.findSubmission.mockResolvedValue(current);
    };

    it('not_found for an unknown id', async () => {
      lock(null);
      expect(await service.update(404, { status: 'winner' })).toEqual({
        kind: 'not_found',
      });
    });

    it('a new winner demotes the old one in the same lock (SC-82)', async () => {
      lock(row({ id: 2 }));
      await service.update(2, { status: 'winner' });
      expect(ops.demoteWinners).toHaveBeenCalledWith(2);
      expect(ops.updateSubmission).toHaveBeenCalledWith(2, {
        status: 'winner',
        reply: undefined,
      });
      expect(ops.demoteWinners.mock.invocationCallOrder[0]).toBeLessThan(
        ops.updateSubmission.mock.invocationCallOrder[0],
      );
      expect(repo.withIssueLock).toHaveBeenCalledTimes(1);
    });

    it('the same status again returns it to pending', async () => {
      lock(row({ status: 'winner' }));
      await service.update(1, { status: 'winner' });
      expect(ops.updateSubmission).toHaveBeenCalledWith(1, {
        status: 'pending',
        reply: undefined,
      });
      expect(ops.demoteWinners).not.toHaveBeenCalled();
    });

    it('a third finalist is 409 FURRET_LIMIT_REACHED (SC-81)', async () => {
      lock(row());
      ops.countSubmissions.mockResolvedValue(2);
      await expect(
        service.update(1, { status: 'finalist' }),
      ).rejects.toMatchObject({
        code: ApiErrorCode.FURRET_LIMIT_REACHED,
        statusCode: 409,
      });
      expect(ops.countSubmissions).toHaveBeenCalledWith('foto', ['finalist'], {
        excludeId: 1,
      });
      expect(ops.updateSubmission).not.toHaveBeenCalled();
    });

    it('publishing needs a reply, stored or sent (SC-83)', async () => {
      lock(row({ kind: 'carta', imageUrl: null, text: 'Hola' }));
      expect(await service.update(1, { status: 'published' })).toMatchObject({
        kind: 'invalid',
      });
      expect(
        await service.update(1, { status: 'published', reply: '   ' }),
      ).toMatchObject({ kind: 'invalid' });
      expect(ops.updateSubmission).not.toHaveBeenCalled();

      expect(
        await service.update(1, { status: 'published', reply: ' Gracias ' }),
      ).toMatchObject({ kind: 'ok' });
      expect(ops.updateSubmission).toHaveBeenCalledWith(1, {
        status: 'published',
        reply: 'Gracias',
      });
    });

    it('a stored reply is enough to publish', async () => {
      lock(row({ kind: 'carta', text: 'Hola', reply: 'Gracias' }));
      expect(await service.update(1, { status: 'published' })).toMatchObject({
        kind: 'ok',
      });
    });

    it('a third published letter is 409 FURRET_LIMIT_REACHED (SC-84)', async () => {
      lock(row({ kind: 'carta', text: 'Hola', reply: 'Gracias' }));
      ops.countSubmissions.mockResolvedValue(2);
      await expect(
        service.update(1, { status: 'published' }),
      ).rejects.toMatchObject({ code: ApiErrorCode.FURRET_LIMIT_REACHED });
    });

    it('retiring a published letter returns it to pending and keeps the reply', async () => {
      lock(row({ kind: 'carta', status: 'published', reply: 'Gracias' }));
      await service.update(1, { status: 'published' });
      expect(ops.updateSubmission).toHaveBeenCalledWith(1, {
        status: 'pending',
        reply: undefined,
      });
    });

    it('rejects a status the kind cannot hold and a reply on a photo', async () => {
      lock(row());
      expect(await service.update(1, { status: 'published' })).toMatchObject({
        kind: 'invalid',
      });
      expect(await service.update(1, { reply: 'hi' })).toMatchObject({
        kind: 'invalid',
      });
      lock(row({ kind: 'carta' }));
      expect(await service.update(1, { status: 'winner' })).toMatchObject({
        kind: 'invalid',
      });
    });

    it('recovering a dropped one the player already replaced is 409 QUOTA', async () => {
      lock(row({ status: 'dropped' }));
      ops.countSubmissions.mockResolvedValue(1);
      await expect(
        service.update(1, { status: 'dropped' }),
      ).rejects.toBeInstanceOf(ConflictError);
      expect(ops.countSubmissions).toHaveBeenCalledWith(
        'foto',
        ['pending', 'finalist', 'winner', 'published'],
        { userUuid: UUID, excludeId: 1 },
      );
    });

    it('recovering a dropped one with no replacement goes back to pending', async () => {
      lock(row({ status: 'dropped' }));
      await service.update(1, { status: 'dropped' });
      expect(ops.updateSubmission).toHaveBeenCalledWith(1, {
        status: 'pending',
        reply: undefined,
      });
    });
  });

  describe('getShowcase()', () => {
    it('splits winner, finalists and published letters without any uuid', async () => {
      repo.listShowcase.mockResolvedValue([
        row({ id: 1, status: 'winner' }),
        row({ id: 2, status: 'finalist' }),
        row({ id: 3, kind: 'carta', status: 'published', reply: 'Gracias' }),
      ]);
      const showcase = await service.getShowcase(5);
      expect(showcase.winnerPhoto?.id).toBe(1);
      expect(showcase.finalistPhotos.map((p) => p.id)).toEqual([2]);
      expect(showcase.letters[0]).toMatchObject({ id: 3, reply: 'Gracias' });
      expect(JSON.stringify(showcase)).not.toContain(UUID);
      expect(JSON.stringify(showcase)).not.toContain(OTHER);
    });

    it('is empty, never an error, when the read fails', async () => {
      repo.listShowcase.mockRejectedValue(new Error('table missing'));
      expect(await service.getShowcase(5)).toEqual({
        winnerPhoto: null,
        finalistPhotos: [],
        letters: [],
      });
    });
  });
});
