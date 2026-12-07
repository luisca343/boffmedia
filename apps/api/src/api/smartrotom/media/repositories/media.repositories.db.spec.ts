import { inArray } from 'drizzle-orm';
import {
  describeIntegration,
  getIntegrationDatabase,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import {
  rotomMediaFollows,
  rotomMediaHistory,
  rotomMediaSavedVideos,
  rotomMediaSettings,
} from '@/_db/schema/SmartRotomMedia';
import { MediaLibraryRepository } from './media-library.repository';
import { MediaHistoryRepository } from './media-history.repository';
import { MediaSettingsRepository } from './media-settings.repository';

const A = 'aaaaaaaa-0000-0000-0000-00000000000a';
const B = 'bbbbbbbb-0000-0000-0000-00000000000b';
const C = 'cccccccc-0000-0000-0000-00000000000c';
const v = (n: number) => `video${String(n).padStart(6, '0')}`;

describeIntegration('Media library repositories (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let library: MediaLibraryRepository;
  let history: MediaHistoryRepository;
  let settings: MediaSettingsRepository;
  const players = [A, B, C];

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    library = new MediaLibraryRepository(db as never);
    history = new MediaHistoryRepository(db as never);
    settings = new MediaSettingsRepository(db as never);
    await db
      .insert(rotomUsers)
      .values(players.map((uuid, i) => ({ uuid, username: `media-fx-${i}` })))
      .onDuplicateKeyUpdate({ set: { username: 'media-fx' } });
  });

  beforeEach(async () => {
    // FK cascade clears the library tables with the users.
    await db
      .delete(rotomMediaFollows)
      .where(inArray(rotomMediaFollows.uuid, players));
    await db
      .delete(rotomMediaSavedVideos)
      .where(inArray(rotomMediaSavedVideos.uuid, players));
    await db
      .delete(rotomMediaHistory)
      .where(inArray(rotomMediaHistory.uuid, players));
    await db
      .delete(rotomMediaSettings)
      .where(inArray(rotomMediaSettings.uuid, players));
  });

  afterAll(async () => {
    await db.delete(rotomUsers).where(inArray(rotomUsers.uuid, players));
    await teardownIntegration();
  });

  it('follows upsert on the unique key and stay per owner', async () => {
    await library.upsertFollow(A, 'twitch', '123');
    await library.upsertFollow(A, 'twitch', '123');
    await library.upsertFollow(B, 'twitch', '123');
    expect(await library.countFollows(A)).toBe(1);
    expect((await library.listFollows(B)).length).toBe(1);
    await library.deleteFollow(A, 'twitch', '123');
    expect(await library.countFollows(A)).toBe(0);
    expect(await library.countFollows(B)).toBe(1);
  });

  it('saved upserts keep the first date and list newest first with limit+1', async () => {
    await library.upsertSaved(A, 'later', 'aaaaaaaaaaa');
    const first = await library.findSaved(A, 'later', 'aaaaaaaaaaa');
    await library.upsertSaved(A, 'later', 'aaaaaaaaaaa');
    await library.upsertSaved(A, 'later', 'bbbbbbbbbbb');
    await library.upsertSaved(A, 'liked', 'aaaaaaaaaaa');
    expect(await library.countSaved(A, 'later')).toBe(2);
    expect(
      (await library.findSaved(A, 'later', 'aaaaaaaaaaa'))?.createdAt,
    ).toEqual(first?.createdAt);
    expect((await library.savedKinds(A, 'aaaaaaaaaaa')).sort()).toEqual([
      'later',
      'liked',
    ]);
    const rows = await library.listSaved(A, 'later', 0, 1);
    expect(rows).toHaveLength(2);
    expect(rows[0].videoId).toBe('bbbbbbbbbbb');
  });

  it('settings: no row, then upsert changes only the given field', async () => {
    expect(await settings.get(A)).toBeUndefined();
    await settings.upsert(A, { historyPaused: true });
    const row = await settings.get(A);
    expect(row).toMatchObject({ historyPaused: true });
    await settings.upsert(A, {});
    expect((await settings.get(A))?.historyPaused).toBe(true);
  });

  describe('history', () => {
    const item = (id: string, over = {}) => ({
      provider: 'youtube' as const,
      itemKind: 'video' as const,
      itemId: id,
      positionSec: 10,
      durationSec: 100,
      ...over,
    });

    it('record upserts one row per item', async () => {
      await history.upsertRecord(A, item(v(1)));
      await history.upsertRecord(A, item(v(1), { positionSec: 50 }));
      expect(await history.count(A)).toBe(1);
      const row = await history.find(A, 'youtube', 'video', v(1));
      expect(row?.positionSec).toBe(50);
    });

    it('import keeps GREATEST(updated_at): an older import never lowers it', async () => {
      const recent = new Date(Date.now() - 3_600_000);
      const older = new Date(Date.now() - 10 * 86_400_000);
      await history.upsertImport(A, { ...item(v(2)), watchedAt: recent });
      await history.upsertImport(A, {
        ...item(v(2), { positionSec: 99 }),
        watchedAt: older,
      });
      const row = await history.find(A, 'youtube', 'video', v(2));
      expect(
        Math.abs((row?.updatedAt.getTime() ?? 0) - recent.getTime()),
      ).toBeLessThan(2000);
      expect(row?.positionSec).toBe(10);

      const newer = new Date(Date.now() - 60_000);
      await history.upsertImport(A, {
        ...item(v(2), { positionSec: 77 }),
        watchedAt: newer,
      });
      const after = await history.find(A, 'youtube', 'video', v(2));
      expect(after?.positionSec).toBe(77);
      expect(after!.updatedAt.getTime()).toBeGreaterThan(recent.getTime());
    });

    it('list filters resumable 5-95 % and trim removes the oldest', async () => {
      await history.upsertRecord(A, item(v(3), { positionSec: 1 }));
      await history.upsertRecord(A, item(v(4), { positionSec: 50 }));
      await history.upsertRecord(A, item(v(5), { positionSec: 99 }));
      const rows = await history.list(
        A,
        { resumable: { minPercent: 5, maxPercent: 95 } },
        0,
        20,
      );
      expect(rows.map((r) => r.itemId)).toEqual([v(4)]);
      expect(await history.trimOldest(A, 2)).toBe(1);
      expect(await history.count(A)).toBe(2);
      await history.deleteOne(A, 'youtube', 'video', v(4));
      expect(await history.deleteAll(A)).toBe(1);
    });

    it('ranking: 2+ viewers, paused players excluded, ordered by viewers', async () => {
      const opts = {
        windowDays: 7,
        minViewers: 2,
        limit: 20,
        excludePaused: true,
      };
      await history.upsertRecord(A, item(v(10)));
      await history.upsertRecord(B, item(v(10)));
      await history.upsertRecord(C, item(v(10)));
      await history.upsertRecord(A, item(v(11)));
      await history.upsertRecord(B, item(v(11)));
      await history.upsertRecord(A, item(v(12)));
      const rows = await history.weeklyRanking(opts);
      const mine = rows.filter((r) => r.itemId.startsWith('video0000'));
      expect(mine.map((r) => [r.itemId, r.viewers])).toEqual([
        [v(10), 3],
        [v(11), 2],
      ]);

      await settings.upsert(C, { historyPaused: true });
      const paused = (await history.weeklyRanking(opts)).filter((r) =>
        r.itemId.startsWith('video0000'),
      );
      expect(paused.map((r) => [r.itemId, r.viewers])).toEqual([
        [v(10), 2],
        [v(11), 2],
      ]);

      const all = await history.weeklyRanking({
        ...opts,
        excludePaused: false,
      });
      expect(all.find((r) => r.itemId === v(10))?.viewers).toBe(3);
    });
  });
});
