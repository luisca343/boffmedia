import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { HistoryService } from './history.service';

jest.mock('@/config/env', () => ({ env: {} }));

const UUID = '11111111-1111-1111-1111-111111111111';
const VIDEO = 'dQw4w9WgXcQ';
const NOW = new Date('2026-12-07T12:00:00Z');

describe('HistoryService', () => {
  let history: Record<string, jest.Mock>;
  let settings: Record<string, jest.Mock>;
  let service: HistoryService;

  beforeEach(() => {
    history = {
      upsertRecord: jest.fn().mockResolvedValue(undefined),
      upsertImport: jest.fn().mockResolvedValue(undefined),
      find: jest.fn().mockResolvedValue(undefined),
      list: jest.fn().mockResolvedValue([]),
      trimOldest: jest.fn().mockResolvedValue(0),
      deleteOne: jest.fn().mockResolvedValue(undefined),
      deleteAll: jest.fn().mockResolvedValue(3),
    };
    settings = { get: jest.fn().mockResolvedValue(undefined) };
    service = new HistoryService(history as never, settings as never);
  });

  const pause = () => settings.get.mockResolvedValue({ historyPaused: true });
  const rejection = async (p: Promise<unknown>) => {
    try {
      await p;
    } catch (e) {
      return e as { code: string; statusCode: number };
    }
    throw new Error('expected a rejection');
  };
  const rec = (over: Record<string, unknown> = {}) =>
    ({
      provider: 'youtube',
      itemKind: 'video',
      itemId: VIDEO,
      positionSec: 30,
      durationSec: 100,
      ...over,
    }) as never;

  describe('record', () => {
    it('writes with the caller uuid and trims to 1000', async () => {
      expect(await service.record(UUID, rec())).toEqual({
        recorded: true,
        paused: false,
      });
      expect(history.upsertRecord).toHaveBeenCalledWith(UUID, {
        provider: 'youtube',
        itemKind: 'video',
        itemId: VIDEO,
        positionSec: 30,
        durationSec: 100,
      });
      expect(history.trimOldest).toHaveBeenCalledWith(UUID, 1000);
    });

    it('paused: no write, recorded false (B-43)', async () => {
      pause();
      expect(await service.record(UUID, rec())).toEqual({
        recorded: false,
        paused: true,
      });
      expect(history.upsertRecord).not.toHaveBeenCalled();
      expect(history.trimOldest).not.toHaveBeenCalled();
    });

    it('clamps position into [0, duration]', async () => {
      await service.record(UUID, rec({ positionSec: 500 }));
      expect(history.upsertRecord.mock.calls[0][1]).toMatchObject({
        positionSec: 100,
        durationSec: 100,
      });
    });

    it('keeps position only for a youtube video', async () => {
      await service.record(
        UUID,
        rec({
          provider: 'twitch',
          itemKind: 'clip',
          itemId: 'SlugOfAClip-1',
          positionSec: 5,
          durationSec: 9,
        }),
      );
      expect(history.upsertRecord.mock.calls[0][1]).toMatchObject({
        positionSec: null,
        durationSec: null,
      });
    });

    it('refuses ids that do not fit provider and kind', async () => {
      for (const dto of [
        rec({ itemId: 'short' }),
        rec({ itemKind: 'stream' }),
        rec({ provider: 'twitch', itemKind: 'video', itemId: 'abc' }),
        rec({ provider: 'twitch', itemKind: 'stream', itemId: 'bad id!' }),
      ]) {
        const e = await rejection(service.record(UUID, dto));
        expect(e.code).toBe(ApiErrorCode.MEDIA_ITEM_INVALID);
        expect(e.statusCode).toBe(400);
      }
      expect(history.upsertRecord).not.toHaveBeenCalled();
    });
  });

  describe('import', () => {
    const item = (over: Record<string, unknown> = {}) => ({
      provider: 'youtube',
      itemKind: 'video',
      itemId: VIDEO,
      watchedAt: '2026-12-01T00:00:00Z',
      positionSec: 10,
      durationSec: 100,
      ...over,
    });

    it('imports valid items, skips invalid ones', async () => {
      const res = await service.importDevice(
        UUID,
        { items: [item(), item({ itemId: 'bad' })] } as never,
        NOW,
      );
      expect(res).toEqual({ imported: 1, skipped: 1, paused: false });
      expect(history.upsertImport).toHaveBeenCalledTimes(1);
      expect(history.upsertImport.mock.calls[0][0]).toBe(UUID);
      expect(history.trimOldest).toHaveBeenCalledWith(UUID, 1000);
    });

    it('refuses a batch where every item is invalid', async () => {
      const e = await rejection(
        service.importDevice(
          UUID,
          { items: [item({ itemId: 'bad' })] } as never,
          NOW,
        ),
      );
      expect(e.code).toBe(ApiErrorCode.MEDIA_ITEM_INVALID);
    });

    it('an empty batch imports nothing without error', async () => {
      expect(
        await service.importDevice(UUID, { items: [] } as never, NOW),
      ).toEqual({ imported: 0, skipped: 0, paused: false });
    });

    it('paused: imported 0, nothing written (B-44)', async () => {
      pause();
      expect(
        await service.importDevice(UUID, { items: [item()] } as never, NOW),
      ).toEqual({ imported: 0, skipped: 0, paused: true });
      expect(history.upsertImport).not.toHaveBeenCalled();
    });

    it('clamps watchedAt into [now - 365 d, now]', async () => {
      await service.importDevice(
        UUID,
        {
          items: [
            item({ watchedAt: '2020-01-01T00:00:00Z' }),
            item({ itemId: 'aaaaaaaaaaa', watchedAt: '2030-01-01T00:00:00Z' }),
            item({ itemId: 'bbbbbbbbbbb', watchedAt: '2026-12-01T00:00:00Z' }),
          ],
        } as never,
        NOW,
      );
      const at = history.upsertImport.mock.calls.map((c) => c[1].watchedAt);
      expect(at[0]).toEqual(new Date(NOW.getTime() - 365 * 86_400_000));
      expect(at[1]).toEqual(NOW);
      expect(at[2]).toEqual(new Date('2026-12-01T00:00:00Z'));
    });

    it('is idempotent at the service level: it only ever upserts, never inserts blindly', async () => {
      const dto = { items: [item()] } as never;
      await service.importDevice(UUID, dto, NOW);
      await service.importDevice(UUID, dto, NOW);
      expect(history.upsertImport).toHaveBeenCalledTimes(2);
      expect(history.upsertRecord).not.toHaveBeenCalled();
      // The repository's upsert keeps GREATEST(updated_at); see the db spec.
    });
  });

  describe('reads and removal', () => {
    it('list passes the resumable window and the paused flag', async () => {
      pause();
      history.list.mockResolvedValue([
        {
          provider: 'youtube',
          itemKind: 'video',
          itemId: VIDEO,
          positionSec: 10,
          durationSec: 100,
          updatedAt: NOW,
        },
      ]);
      const page = await service.list(UUID, {
        provider: 'youtube',
        resumable: 'true',
      } as never);
      expect(history.list).toHaveBeenCalledWith(
        UUID,
        { provider: 'youtube', resumable: { minPercent: 5, maxPercent: 95 } },
        0,
        20,
      );
      expect(page.paused).toBe(true);
      expect(page.items[0].watchedAt).toBe(NOW.toISOString());
      expect(page.hasMore).toBe(false);
    });

    it('getItem answers entry null when never watched', async () => {
      expect(await service.getItem(UUID, 'youtube', 'video', VIDEO)).toEqual({
        entry: null,
      });
      expect(history.find).toHaveBeenCalledWith(
        UUID,
        'youtube',
        'video',
        VIDEO,
      );
    });

    it('removeItem and clear are scoped to the caller', async () => {
      await service.removeItem(UUID, 'youtube', 'video', VIDEO);
      expect(history.deleteOne).toHaveBeenCalledWith(
        UUID,
        'youtube',
        'video',
        VIDEO,
      );
      expect(await service.clear(UUID)).toEqual({ deleted: 3 });
      expect(history.deleteAll).toHaveBeenCalledWith(UUID, undefined);
      await service.clear(UUID, 'twitch');
      expect(history.deleteAll).toHaveBeenLastCalledWith(UUID, 'twitch');
    });
  });
});
