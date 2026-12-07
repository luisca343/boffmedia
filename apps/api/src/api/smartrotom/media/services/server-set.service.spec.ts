import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { MediaUpstreamError } from '../clients/media-upstream.error';
import { ServerSetService } from './server-set.service';

jest.mock('@/config/env', () => ({ env: {} }));

const user = (id: string, login: string) => ({
  id,
  login,
  displayName: login.toUpperCase(),
  profileImageUrl: `https://img/${login}.png`,
});

const stream = (userId: string, viewerCount: number) => ({
  userId,
  login: `u${userId}`,
  displayName: `U${userId}`,
  gameId: '1',
  gameName: 'Game',
  title: `t${userId}`,
  viewerCount,
  startedAt: '2026-12-07T10:00:00Z',
  language: 'es',
  thumbnailUrl: 'https://t/{width}x{height}.jpg',
});

describe('ServerSetService', () => {
  let links: { listWallCreators: jest.Mock };
  let sources: { listByProvider: jest.Mock };
  let helix: Record<string, jest.Mock>;
  let youtube: Record<string, jest.Mock>;
  let service: ServerSetService;

  beforeEach(() => {
    links = {
      listWallCreators: jest.fn().mockResolvedValue([
        {
          userId: 1,
          twitchId: '10',
          login: 'linked',
          username: 'boff',
          uuid: 'uuid-1',
          playerName: 'Steve',
        },
      ]),
    };
    sources = { listByProvider: jest.fn().mockResolvedValue([]) };
    helix = {
      isConfigured: jest.fn().mockReturnValue(true),
      usersByIds: jest
        .fn()
        .mockImplementation(async (ids: string[]) =>
          ids.map((id) => user(id, `u${id}`)),
        ),
      streamsByUserIds: jest.fn().mockResolvedValue([]),
      nextSegment: jest.fn().mockResolvedValue(null),
    };
    youtube = {
      isConfigured: jest.fn().mockReturnValue(true),
      playlistItems: jest.fn(),
      videos: jest.fn(),
    };
    service = new ServerSetService(
      links as never,
      sources as never,
      helix as never,
      youtube as never,
    );
  });

  const curated = (externalId: string) => ({
    provider: 'twitch',
    sourceType: 'channel',
    externalId,
    kind: 'creator',
    feedPlaylistId: null,
  });

  describe('creators', () => {
    it('unions consenting linked accounts with curated twitch sources; linked wins on a shared id', async () => {
      sources.listByProvider.mockResolvedValue([curated('10'), curated('20')]);
      const out = await service.creators();
      expect(out.map((c) => [c.twitchUserId, c.source])).toEqual([
        ['10', 'linked'],
        ['20', 'curated'],
      ]);
      expect(out[0].player).toEqual({ uuid: 'uuid-1', name: 'Steve' });
      expect(out[1].player).toBeNull();
    });

    it('asks the repository only for consenting links (non-consenting never reach the set)', async () => {
      await service.creators();
      expect(links.listWallCreators).toHaveBeenCalledTimes(1);
      const out = await service.creators();
      expect(out.map((c) => c.twitchUserId)).toEqual(['10']);
    });

    it('is cached for 10 minutes and invalidated explicitly', async () => {
      await service.creators();
      await service.creators();
      expect(links.listWallCreators).toHaveBeenCalledTimes(1);
      service.invalidate();
      await service.creators();
      expect(links.listWallCreators).toHaveBeenCalledTimes(2);
    });

    it('answers the coded 503 when Twitch credentials are missing, never an empty list', async () => {
      helix.isConfigured.mockReturnValue(false);
      links.listWallCreators.mockResolvedValue([]);
      await expect(service.creators()).rejects.toMatchObject({
        code: ApiErrorCode.MEDIA_UPSTREAM_NOT_CONFIGURED,
        statusCode: 503,
      });
    });

    it('answers MEDIA_TWITCH_UNAVAILABLE when Helix fails with nothing cached', async () => {
      helix.usersByIds.mockRejectedValue(new MediaUpstreamError('twitch', 500));
      await expect(service.creators()).rejects.toMatchObject({
        code: ApiErrorCode.MEDIA_TWITCH_UNAVAILABLE,
        statusCode: 503,
      });
    });
  });

  describe('wall', () => {
    beforeEach(() => {
      links.listWallCreators.mockResolvedValue([
        {
          userId: 1,
          twitchId: '1',
          login: 'a',
          username: 'a',
          uuid: null,
          playerName: null,
        },
        {
          userId: 2,
          twitchId: '2',
          login: 'b',
          username: 'b',
          uuid: null,
          playerName: null,
        },
        {
          userId: 3,
          twitchId: '3',
          login: 'c',
          username: 'c',
          uuid: null,
          playerName: null,
        },
      ]);
    });

    it('sorts live streams by viewers and sizes the thumbnail', async () => {
      helix.streamsByUserIds.mockResolvedValue([
        stream('1', 5),
        stream('3', 50),
        stream('2', 20),
      ]);
      const wall = await service.wall();
      expect(wall.live.map((s) => s.twitchUserId)).toEqual(['3', '2', '1']);
      expect(wall.live[0].thumbnailUrl).toBe('https://t/440x248.jpg');
      expect(wall.live[0].source).toBe('linked');
    });

    it('next is the earliest future segment among non-live creators, null when none', async () => {
      helix.streamsByUserIds.mockResolvedValue([stream('1', 5)]);
      helix.nextSegment.mockImplementation(async (id: string) =>
        id === '2'
          ? {
              startTime: '2026-12-09T18:00:00Z',
              title: 'later',
              categoryName: null,
            }
          : {
              startTime: '2026-12-08T18:00:00Z',
              title: 'soon',
              categoryName: 'Pokemon',
            },
      );
      const wall = await service.wall();
      expect(helix.nextSegment).not.toHaveBeenCalledWith('1');
      expect(wall.next).toMatchObject({
        twitchUserId: '3',
        title: 'soon',
        categoryName: 'Pokemon',
      });

      service.invalidate();
      helix.nextSegment.mockResolvedValue(null);
      const none = await new ServerSetService(
        links as never,
        sources as never,
        helix as never,
        youtube as never,
      ).wall();
      expect(none.next).toBeNull();
    });

    it('a failing schedule lookup never fails the wall', async () => {
      helix.streamsByUserIds.mockResolvedValue([]);
      helix.nextSegment.mockRejectedValue(
        new MediaUpstreamError('twitch', 500),
      );
      const wall = await service.wall();
      expect(wall.next).toBeNull();
    });

    it('is cached for 60 s', async () => {
      await service.wall();
      await service.wall();
      expect(helix.streamsByUserIds).toHaveBeenCalledTimes(1);
    });

    it('empty set with Twitch configured is an honest empty wall', async () => {
      links.listWallCreators.mockResolvedValue([]);
      const wall = await service.wall();
      expect(wall).toMatchObject({ live: [], next: null });
      expect(helix.streamsByUserIds).not.toHaveBeenCalled();
    });

    it('upstream failure with an empty cache is MEDIA_TWITCH_UNAVAILABLE, not an empty wall', async () => {
      helix.streamsByUserIds.mockRejectedValue(
        new MediaUpstreamError('twitch', 502),
      );
      await expect(service.wall()).rejects.toMatchObject({
        code: ApiErrorCode.MEDIA_TWITCH_UNAVAILABLE,
      });
    });

    it('serves the stale wall when the upstream fails after it expired', async () => {
      const now = jest.spyOn(Date, 'now');
      now.mockReturnValue(1_000_000);
      helix.streamsByUserIds.mockResolvedValue([stream('1', 9)]);
      const first = await service.wall();

      now.mockReturnValue(1_000_000 + 2 * 60_000);
      helix.streamsByUserIds.mockRejectedValue(
        new MediaUpstreamError('twitch', 502),
      );
      const second = await service.wall();
      expect(second).toEqual(first);
      now.mockRestore();
    });
  });

  describe('serverRails', () => {
    const src = (id: string, kind: string) => ({
      provider: 'youtube',
      sourceType: 'channel',
      externalId: id,
      kind,
      feedPlaylistId: `UU${id}`,
    });
    const video = (id: string, publishedAt: string, durationSec = 600) => ({
      id,
      title: id,
      channelId: 'c',
      channelTitle: 'C',
      thumbnailUrl: 't',
      publishedAt,
      durationSec,
    });

    it('answers the coded 503 when the YouTube key is missing', async () => {
      youtube.isConfigured.mockReturnValue(false);
      await expect(service.serverRails()).rejects.toMatchObject({
        code: ApiErrorCode.MEDIA_UPSTREAM_NOT_CONFIGURED,
        statusCode: 503,
      });
    });

    it('empty set gives empty arrays, null featured and no upstream call', async () => {
      const rails = await service.serverRails();
      expect(rails).toMatchObject({
        featured: null,
        replays: [],
        guides: [],
        creators: [],
      });
      expect(youtube.playlistItems).not.toHaveBeenCalled();
    });

    it('splits by kind, newest first, featured = newest replay, live videos left out', async () => {
      sources.listByProvider.mockResolvedValue([
        src('r', 'replays'),
        src('g', 'guides'),
      ]);
      youtube.playlistItems.mockImplementation(async (playlist: string) =>
        playlist === 'UUr'
          ? [
              { videoId: 'old', publishedAt: '' },
              { videoId: 'new', publishedAt: '' },
              { videoId: 'live', publishedAt: '' },
            ]
          : [{ videoId: 'guide', publishedAt: '' }],
      );
      youtube.videos.mockResolvedValue([
        video('old', '2026-12-01T00:00:00Z'),
        video('new', '2026-12-05T00:00:00Z'),
        video('live', '2026-12-06T00:00:00Z', 0),
        video('guide', '2026-12-07T00:00:00Z'),
      ]);
      const rails = await service.serverRails();
      expect(rails.replays.map((v) => v.videoId)).toEqual(['new', 'old']);
      expect(rails.featured?.videoId).toBe('new');
      expect(rails.guides.map((v) => v.videoId)).toEqual(['guide']);
      expect(rails.guides[0].kind).toBe('guides');
      expect(youtube.videos).toHaveBeenCalledTimes(1);
    });

    it('is cached for 10 minutes', async () => {
      sources.listByProvider.mockResolvedValue([src('r', 'replays')]);
      youtube.playlistItems.mockResolvedValue([
        { videoId: 'a', publishedAt: '' },
      ]);
      youtube.videos.mockResolvedValue([video('a', '2026-12-01T00:00:00Z')]);
      await service.serverRails();
      await service.serverRails();
      expect(youtube.playlistItems).toHaveBeenCalledTimes(1);
    });

    it('all sources failing is MEDIA_YOUTUBE_UNAVAILABLE; a partial failure still serves the rest', async () => {
      sources.listByProvider.mockResolvedValue([
        src('r', 'replays'),
        src('g', 'guides'),
      ]);
      youtube.playlistItems.mockRejectedValue(
        new MediaUpstreamError('youtube', 403),
      );
      await expect(service.serverRails()).rejects.toMatchObject({
        code: ApiErrorCode.MEDIA_YOUTUBE_UNAVAILABLE,
      });

      youtube.playlistItems.mockImplementation(async (playlist: string) => {
        if (playlist === 'UUg') throw new MediaUpstreamError('youtube', 500);
        return [{ videoId: 'a', publishedAt: '' }];
      });
      youtube.videos.mockResolvedValue([video('a', '2026-12-01T00:00:00Z')]);
      const rails = await service.serverRails();
      expect(rails.replays).toHaveLength(1);
    });
  });
});
