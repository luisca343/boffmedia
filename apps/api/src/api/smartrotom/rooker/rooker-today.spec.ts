const OTHER = '11111111-1111-4111-8111-111111111111';
const VIEWER = '22222222-2222-4222-8222-222222222222';
const FRIEND = '33333333-3333-4333-8333-333333333333';
const STRANGER = '44444444-4444-4444-8444-444444444444';
const NO_PROFILE = '55555555-5555-4555-8555-555555555555';

jest.mock('@/config/env', () => ({
  get env() {
    return { TERAS_API_TOKEN: 'x', JWT_SECRET: 'x'.repeat(32) };
  },
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const { RookerTodayService } =
  require('./services/rooker-today.service') as typeof import('./services/rooker-today.service');
const { INSTITUTION_UUIDS } =
  require('./institutions') as typeof import('./institutions');
/* eslint-enable @typescript-eslint/no-require-imports */

const profile = (uuid: string, handle: string) => ({
  uuid,
  username: handle,
  handle,
  displayName: null,
  partnerPokemonId: null,
  followers: 0,
});

describe('RookerTodayService', () => {
  const repo = {
    topReactedSince: jest.fn(),
    hydrate: jest.fn(),
    findFollowees: jest.fn(),
    profilesByUuids: jest.fn(),
  };
  const statuses = new Map<string, 'online' | 'ingame'>();
  const presence = {
    onlineUuids: () => [...statuses.keys()],
    get: (uuid: string) => statuses.get(uuid) ?? 'offline',
  };
  const safety = { hiddenAuthorsFor: jest.fn() };
  const service = new RookerTodayService(
    repo as never,
    presence as never,
    safety as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    statuses.clear();
    safety.hiddenAuthorsFor.mockResolvedValue([]);
    repo.topReactedSince.mockResolvedValue(null);
    repo.hydrate.mockResolvedValue([]);
    repo.findFollowees.mockResolvedValue([]);
    repo.profilesByUuids.mockImplementation(async (uuids: string[]) =>
      uuids.filter((u) => u !== NO_PROFILE).map((u) => profile(u, `h${u[0]}`)),
    );
  });

  describe('top trino', () => {
    it('is null when nothing was reacted to (the block hides)', async () => {
      const today = await service.getToday(VIEWER);
      expect(today.top).toBeNull();
      expect(repo.hydrate).not.toHaveBeenCalled();
    });

    it('asks for the last 24 hours and hydrates with the viewer', async () => {
      const row = { postId: 7, surfacedAt: new Date(), retrinoByUuid: null };
      repo.topReactedSince.mockResolvedValue(row);
      repo.hydrate.mockResolvedValue([{ id: 7 }]);

      const today = await service.getToday(VIEWER);

      expect(today.top).toEqual({ id: 7 });
      const since = repo.topReactedSince.mock.calls[0][0] as Date;
      expect(
        Math.abs(Date.now() - since.getTime() - 24 * 60 * 60 * 1000),
      ).toBeLessThan(5000);
      expect(repo.hydrate).toHaveBeenCalledWith([row], VIEWER);
    });

    it('is null when hydration drops the row (hidden or deleted meanwhile)', async () => {
      repo.topReactedSince.mockResolvedValue({
        postId: 7,
        surfacedAt: new Date(),
        retrinoByUuid: null,
      });
      repo.hydrate.mockResolvedValue([]);
      expect((await service.getToday()).top).toBeNull();
    });
  });

  describe('playing now', () => {
    it('is empty when nobody is connected (the block hides)', async () => {
      expect((await service.getToday(VIEWER)).playing).toEqual([]);
      expect(repo.profilesByUuids).not.toHaveBeenCalled();
    });

    it('excludes the viewer, institution accounts and players with no profile', async () => {
      statuses.set(VIEWER, 'ingame');
      statuses.set(INSTITUTION_UUIDS.gobierno, 'online');
      statuses.set(INSTITUTION_UUIDS.liga, 'ingame');
      statuses.set(NO_PROFILE, 'online');
      statuses.set(OTHER, 'online');

      const { playing } = await service.getToday(VIEWER);

      expect(playing.map((p) => p.profile.uuid)).toEqual([OTHER]);
      expect(repo.profilesByUuids.mock.calls[0][0]).toEqual(
        expect.not.arrayContaining([VIEWER, INSTITUTION_UUIDS.gobierno]),
      );
    });

    it('puts followed players first, then in game before web, and flags follows', async () => {
      statuses.set(STRANGER, 'ingame');
      statuses.set(OTHER, 'online');
      statuses.set(FRIEND, 'online');
      repo.findFollowees.mockResolvedValue([FRIEND]);

      const { playing } = await service.getToday(VIEWER);

      expect(
        playing.map((p) => [p.profile.uuid, p.status, p.isFollowing]),
      ).toEqual([
        [FRIEND, 'online', true],
        [STRANGER, 'ingame', false],
        [OTHER, 'online', false],
      ]);
    });

    it('caps the list at six', async () => {
      for (let i = 0; i < 9; i++) {
        statuses.set(`aaaaaaa${i}-aaaa-4aaa-8aaa-aaaaaaaaaaaa`, 'online');
      }
      expect((await service.getToday(VIEWER)).playing).toHaveLength(6);
    });

    it('lists nobody for a guest: presence needs a session everywhere else', async () => {
      statuses.set(OTHER, 'ingame');

      const { playing } = await service.getToday(undefined);

      expect(playing).toEqual([]);
      expect(repo.findFollowees).not.toHaveBeenCalled();
      expect(repo.profilesByUuids).not.toHaveBeenCalled();
    });
  });
});

describe('RookerTodayService — muted and blocked players (F5)', () => {
  const MUTED = '66666666-6666-4666-8666-666666666666';
  const repo = {
    topReactedSince: jest.fn(),
    hydrate: jest.fn(),
    findFollowees: jest.fn(),
    profilesByUuids: jest.fn(),
  };
  const safety = { hiddenAuthorsFor: jest.fn() };
  const statuses = new Map<string, 'online' | 'ingame'>();
  const presence = {
    onlineUuids: () => [...statuses.keys()],
    get: (uuid: string) => statuses.get(uuid) ?? 'offline',
  };
  const service = new RookerTodayService(
    repo as never,
    presence as never,
    safety as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    statuses.clear();
    safety.hiddenAuthorsFor.mockResolvedValue([MUTED]);
    repo.topReactedSince.mockResolvedValue(null);
    repo.hydrate.mockResolvedValue([]);
    repo.findFollowees.mockResolvedValue([]);
    repo.profilesByUuids.mockImplementation(async (uuids: string[]) =>
      uuids.map((u) => profile(u, `h${u[0]}`)),
    );
  });

  it('the top trino query skips the hidden authors', async () => {
    await service.getToday(VIEWER);
    expect(repo.topReactedSince).toHaveBeenCalledWith(expect.any(Date), [
      MUTED,
    ]);
  });

  it('Jugando ahora leaves out a hidden player even when connected', async () => {
    statuses.set(MUTED, 'ingame');
    statuses.set(OTHER, 'online');
    const today = await service.getToday(VIEWER);
    expect(today.playing.map((p) => p.profile.uuid)).toEqual([OTHER]);
  });
});
