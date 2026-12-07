import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { MediaUpstreamError } from '../clients/media-upstream.error';
import { SourcesService } from './sources.service';

jest.mock('@/config/env', () => ({ env: {} }));

const CHANNEL = 'UC' + 'a'.repeat(22);
const PLAYLIST = 'PL' + 'b'.repeat(16);

describe('SourcesService', () => {
  let repo: Record<string, jest.Mock>;
  let youtube: Record<string, jest.Mock>;
  let helix: Record<string, jest.Mock>;
  let serverSet: { invalidate: jest.Mock };
  let service: SourcesService;

  const row = (over: Record<string, unknown> = {}) => ({
    id: 1,
    provider: 'youtube',
    sourceType: 'channel',
    externalId: CHANNEL,
    kind: 'replays',
    feedPlaylistId: 'UUfeed',
    createdBy: 7,
    createdAt: new Date('2026-12-07T10:00:00Z'),
    ...over,
  });

  beforeEach(() => {
    repo = {
      list: jest.fn().mockResolvedValue([]),
      findByExternal: jest.fn().mockResolvedValue(undefined),
      insert: jest.fn().mockImplementation(async (v) => row(v)),
      deleteById: jest.fn().mockResolvedValue(true),
    };
    youtube = {
      channels: jest
        .fn()
        .mockResolvedValue([
          { id: CHANNEL, title: 'Canal', uploadsPlaylistId: 'UUfeed' },
        ]),
      playlists: jest
        .fn()
        .mockResolvedValue([{ id: PLAYLIST, title: 'Lista' }]),
    };
    helix = {
      usersByIds: jest.fn().mockResolvedValue([]),
      usersByLogins: jest.fn().mockResolvedValue([]),
    };
    serverSet = { invalidate: jest.fn() };
    service = new SourcesService(
      repo as never,
      youtube as never,
      helix as never,
      serverSet as never,
    );
  });

  const rejection = async (p: Promise<unknown>) => {
    try {
      await p;
    } catch (e) {
      return e as { code: ApiErrorCode; statusCode: number };
    }
    throw new Error('expected a rejection');
  };

  it('checks the channel upstream before inserting and resolves the uploads playlist', async () => {
    const out = await service.add(
      {
        provider: 'youtube',
        sourceType: 'channel',
        externalId: CHANNEL,
        kind: 'replays',
      },
      7,
    );
    expect(youtube.channels).toHaveBeenCalledWith([CHANNEL]);
    expect(youtube.channels.mock.invocationCallOrder[0]).toBeLessThan(
      repo.insert.mock.invocationCallOrder[0],
    );
    expect(repo.insert).toHaveBeenCalledWith(
      expect.objectContaining({ feedPlaylistId: 'UUfeed', createdBy: 7 }),
    );
    expect(out.createdAt).toBe('2026-12-07T10:00:00.000Z');
    expect(serverSet.invalidate).toHaveBeenCalledTimes(1);
  });

  it('uses the playlist itself as feed for a playlist source', async () => {
    await service.add(
      {
        provider: 'youtube',
        sourceType: 'playlist',
        externalId: PLAYLIST,
        kind: 'guides',
      },
      7,
    );
    expect(repo.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        externalId: PLAYLIST,
        feedPlaylistId: PLAYLIST,
      }),
    );
  });

  it('answers 422 MEDIA_SOURCE_NOT_FOUND_UPSTREAM and stores nothing when upstream has no such channel', async () => {
    youtube.channels.mockResolvedValue([]);
    const err = await rejection(
      service.add(
        {
          provider: 'youtube',
          sourceType: 'channel',
          externalId: CHANNEL,
          kind: 'replays',
        },
        7,
      ),
    );
    expect(err.code).toBe(ApiErrorCode.MEDIA_SOURCE_NOT_FOUND_UPSTREAM);
    expect(err.statusCode).toBe(422);
    expect(repo.insert).not.toHaveBeenCalled();
    expect(serverSet.invalidate).not.toHaveBeenCalled();
  });

  it('resolves a Twitch login to the numeric id and stores that', async () => {
    helix.usersByLogins.mockResolvedValue([{ id: '4242', login: 'ash' }]);
    await service.add(
      {
        provider: 'twitch',
        sourceType: 'channel',
        externalId: 'Ash',
        kind: 'creator',
      },
      7,
    );
    expect(helix.usersByLogins).toHaveBeenCalledWith(['Ash']);
    expect(repo.insert).toHaveBeenCalledWith(
      expect.objectContaining({ externalId: '4242', feedPlaylistId: null }),
    );
  });

  it('tries a digits-only Twitch value as an id first, then as a login', async () => {
    helix.usersByLogins.mockResolvedValue([{ id: '99', login: '123' }]);
    await service.add(
      {
        provider: 'twitch',
        sourceType: 'channel',
        externalId: '123',
        kind: 'creator',
      },
      7,
    );
    expect(helix.usersByIds).toHaveBeenCalledWith(['123']);
    expect(repo.insert).toHaveBeenCalledWith(
      expect.objectContaining({ externalId: '99' }),
    );
  });

  it.each([
    [
      {
        provider: 'twitch',
        sourceType: 'playlist',
        externalId: 'ash',
        kind: 'creator',
      },
    ],
    [
      {
        provider: 'twitch',
        sourceType: 'channel',
        externalId: 'ash',
        kind: 'replays',
      },
    ],
    [
      {
        provider: 'youtube',
        sourceType: 'channel',
        externalId: 'not-a-channel',
        kind: 'replays',
      },
    ],
    [
      {
        provider: 'youtube',
        sourceType: 'playlist',
        externalId: CHANNEL,
        kind: 'guides',
      },
    ],
  ])(
    'rejects %j with MEDIA_SOURCE_INVALID before any upstream call',
    async (dto) => {
      const err = await rejection(service.add(dto as never, 7));
      expect(err.code).toBe(ApiErrorCode.MEDIA_SOURCE_INVALID);
      expect(err.statusCode).toBe(400);
      expect(youtube.channels).not.toHaveBeenCalled();
      expect(helix.usersByLogins).not.toHaveBeenCalled();
    },
  );

  it('answers 409 MEDIA_SOURCE_DUPLICATE for an existing source', async () => {
    repo.findByExternal.mockResolvedValue(row());
    const err = await rejection(
      service.add(
        {
          provider: 'youtube',
          sourceType: 'channel',
          externalId: CHANNEL,
          kind: 'replays',
        },
        7,
      ),
    );
    expect(err.code).toBe(ApiErrorCode.MEDIA_SOURCE_DUPLICATE);
    expect(repo.insert).not.toHaveBeenCalled();
  });

  it('maps a duplicate-key race on insert to MEDIA_SOURCE_DUPLICATE', async () => {
    repo.insert.mockRejectedValue({ code: 'ER_DUP_ENTRY' });
    const err = await rejection(
      service.add(
        {
          provider: 'youtube',
          sourceType: 'channel',
          externalId: CHANNEL,
          kind: 'replays',
        },
        7,
      ),
    );
    expect(err.code).toBe(ApiErrorCode.MEDIA_SOURCE_DUPLICATE);
  });

  it('answers the coded 503 when the upstream key is not configured', async () => {
    youtube.channels.mockRejectedValue(
      new MediaUpstreamError('youtube', null, true),
    );
    const err = await rejection(
      service.add(
        {
          provider: 'youtube',
          sourceType: 'channel',
          externalId: CHANNEL,
          kind: 'replays',
        },
        7,
      ),
    );
    expect(err.code).toBe(ApiErrorCode.MEDIA_UPSTREAM_NOT_CONFIGURED);
    expect(err.statusCode).toBe(503);
  });

  it('remove invalidates the caches, and 404s on an unknown id', async () => {
    await service.remove(1);
    expect(serverSet.invalidate).toHaveBeenCalledTimes(1);

    repo.deleteById.mockResolvedValue(false);
    const err = await rejection(service.remove(2));
    expect(err.code).toBe(ApiErrorCode.MEDIA_SOURCE_NOT_FOUND);
    expect(serverSet.invalidate).toHaveBeenCalledTimes(1);
  });
});
