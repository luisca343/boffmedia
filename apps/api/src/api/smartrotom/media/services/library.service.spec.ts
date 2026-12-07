import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { LibraryService } from './library.service';

jest.mock('@/config/env', () => ({ env: {} }));

const UUID = '11111111-1111-1111-1111-111111111111';
const UC = 'UC' + 'a'.repeat(22);
const VIDEO = 'dQw4w9WgXcQ';

describe('LibraryService', () => {
  let repo: Record<string, jest.Mock>;
  let service: LibraryService;

  const follow = (over: Record<string, unknown> = {}) => ({
    id: 1,
    uuid: UUID,
    provider: 'twitch',
    channelId: '12345',
    createdAt: new Date('2026-12-07T10:00:00Z'),
    ...over,
  });
  const saved = (over: Record<string, unknown> = {}) => ({
    id: 1,
    uuid: UUID,
    kind: 'later',
    videoId: VIDEO,
    createdAt: new Date('2026-12-07T10:00:00Z'),
    ...over,
  });

  beforeEach(() => {
    repo = {
      listFollows: jest.fn().mockResolvedValue([]),
      findFollow: jest.fn().mockResolvedValue(undefined),
      countFollows: jest.fn().mockResolvedValue(0),
      upsertFollow: jest.fn().mockResolvedValue(undefined),
      deleteFollow: jest.fn().mockResolvedValue(undefined),
      listSaved: jest.fn().mockResolvedValue([]),
      findSaved: jest.fn().mockResolvedValue(undefined),
      savedKinds: jest.fn().mockResolvedValue([]),
      countSaved: jest.fn().mockResolvedValue(0),
      upsertSaved: jest.fn().mockResolvedValue(undefined),
      deleteSaved: jest.fn().mockResolvedValue(undefined),
    };
    service = new LibraryService(repo as never);
  });

  const rejection = async (p: Promise<unknown>) => {
    try {
      await p;
    } catch (e) {
      return e as { code: string; statusCode: number };
    }
    throw new Error('expected a rejection');
  };

  describe('ownership', () => {
    it('every repository call carries the caller uuid', async () => {
      repo.findFollow.mockResolvedValue(follow());
      await service.listFollows(UUID, 'twitch');
      await service.follow(UUID, {
        provider: 'twitch',
        channelId: '12345',
      } as never);
      await service.unfollow(UUID, 'twitch', '12345');
      await service.listSaved(UUID, 'later');
      await service.savedState(UUID, VIDEO);
      await service.save(UUID, 'later', VIDEO);
      await service.unsave(UUID, 'later', VIDEO);
      for (const mock of Object.values(repo)) {
        for (const call of mock.mock.calls) expect(call[0]).toBe(UUID);
      }
      expect(repo.upsertFollow).toHaveBeenCalled();
      expect(repo.deleteSaved).toHaveBeenCalled();
    });
  });

  describe('follows', () => {
    it('refuses ids that do not fit the provider', async () => {
      const bad = [
        { provider: 'youtube', channelId: '12345' },
        { provider: 'youtube', channelId: 'UCshort' },
        { provider: 'twitch', channelId: UC },
        { provider: 'twitch', channelId: 'login_name' },
        { provider: 'vimeo', channelId: '1' },
      ];
      for (const dto of bad) {
        const e = await rejection(service.follow(UUID, dto as never));
        expect(e.code).toBe(ApiErrorCode.MEDIA_ITEM_INVALID);
        expect(e.statusCode).toBe(400);
      }
      expect(repo.upsertFollow).not.toHaveBeenCalled();
    });

    it('follows without any alert state', async () => {
      await service.follow(UUID, {
        provider: 'twitch',
        channelId: '12345',
      } as never);
      expect(repo.upsertFollow).toHaveBeenCalledWith(UUID, 'twitch', '12345');
    });

    it('is idempotent: a repeat at the cap succeeds, a new follow does not', async () => {
      repo.countFollows.mockResolvedValue(500);
      repo.findFollow.mockResolvedValue(follow());
      await expect(
        service.follow(UUID, {
          provider: 'twitch',
          channelId: '12345',
        } as never),
      ).resolves.toMatchObject({ channelId: '12345' });

      repo.findFollow.mockResolvedValue(undefined);
      const e = await rejection(
        service.follow(UUID, { provider: 'twitch', channelId: '999' } as never),
      );
      expect(e.code).toBe(ApiErrorCode.MEDIA_FOLLOW_LIMIT);
      expect(e.statusCode).toBe(409);
    });

    it('the 500th follow is allowed', async () => {
      repo.countFollows.mockResolvedValue(499);
      await expect(
        service.follow(UUID, { provider: 'twitch', channelId: '999' } as never),
      ).resolves.toBeDefined();
    });

    it('unfollow validates shape and deletes only by the caller uuid', async () => {
      const e = await rejection(service.unfollow(UUID, 'youtube', 'nope'));
      expect(e.code).toBe(ApiErrorCode.MEDIA_ITEM_INVALID);
      await service.unfollow(UUID, 'youtube', UC);
      expect(repo.deleteFollow).toHaveBeenCalledWith(UUID, 'youtube', UC);
    });
  });

  describe('saved videos', () => {
    it('refuses malformed video ids and unknown lists', async () => {
      for (const p of [
        service.save(UUID, 'later', 'short'),
        service.save(UUID, 'later', VIDEO + 'x'),
        service.save(UUID, 'favorites', VIDEO),
        service.savedState(UUID, 'bad id!'),
        service.unsave(UUID, 'liked', '!'),
        service.listSaved(UUID, 'nope'),
      ]) {
        expect((await rejection(p)).code).toBe(ApiErrorCode.MEDIA_ITEM_INVALID);
      }
      expect(repo.upsertSaved).not.toHaveBeenCalled();
    });

    it('is idempotent and keeps the first date on a repeat', async () => {
      repo.findSaved.mockResolvedValue(saved());
      repo.countSaved.mockResolvedValue(1000);
      const res = await service.save(UUID, 'later', VIDEO);
      expect(res).toEqual({
        videoId: VIDEO,
        kind: 'later',
        createdAt: '2026-12-07T10:00:00.000Z',
      });
    });

    it('caps each list at 1000 (409), only for a video not already there', async () => {
      repo.countSaved.mockResolvedValue(1000);
      const e = await rejection(service.save(UUID, 'liked', VIDEO));
      expect(e.code).toBe(ApiErrorCode.MEDIA_SAVED_LIMIT);
      expect(e.statusCode).toBe(409);
      expect(repo.countSaved).toHaveBeenCalledWith(UUID, 'liked');
      expect(repo.upsertSaved).not.toHaveBeenCalled();

      repo.countSaved.mockResolvedValue(999);
      await expect(service.save(UUID, 'liked', VIDEO)).resolves.toBeDefined();
    });

    it('state reflects both lists', async () => {
      repo.savedKinds.mockResolvedValue(['liked']);
      expect(await service.savedState(UUID, VIDEO)).toEqual({
        later: false,
        liked: true,
      });
    });

    it('page reports hasMore from the extra row', async () => {
      repo.listSaved.mockResolvedValue([
        saved(),
        saved({ id: 2 }),
        saved({ id: 3 }),
      ]);
      const page = await service.listSaved(UUID, 'later', 2, 2);
      expect(repo.listSaved).toHaveBeenCalledWith(UUID, 'later', 2, 2);
      expect(page.items).toHaveLength(2);
      expect(page).toMatchObject({ page: 2, limit: 2, hasMore: true });
    });
  });
});
