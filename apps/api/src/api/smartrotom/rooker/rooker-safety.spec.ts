export {};

const ME = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const OTHER = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
const THIRD = 'cccccccc-3333-4333-8333-cccccccccccc';

jest.mock('@/config/env', () => ({
  get env() {
    return { TERAS_API_TOKEN: 'x', JWT_SECRET: 'x'.repeat(32) };
  },
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const { RookerSafetyService } =
  require('./services/rooker-safety.service') as typeof import('./services/rooker-safety.service');
const { RookerBlocksRepository } =
  require('./repositories/rooker-blocks.repository') as typeof import('./repositories/rooker-blocks.repository');
const { RookerService } =
  require('./rooker.service') as typeof import('./rooker.service');
const { INSTITUTION_UUIDS } =
  require('./institutions') as typeof import('./institutions');
/* eslint-enable @typescript-eslint/no-require-imports */

/** A drizzle select chain that resolves to `rows` whatever the conditions. */
const fakeDb = (rows: unknown[]) => {
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.from = () => chain;
  chain.where = () => Promise.resolve(rows);
  return chain;
};

describe('RookerBlocksRepository reads (RF-61, RF-62)', () => {
  const repoWith = (rows: unknown[]) =>
    new RookerBlocksRepository(fakeDb(rows) as never);

  it('hides what the viewer muted or blocked AND who blocked the viewer', async () => {
    const repo = repoWith([
      { blocker: ME, target: OTHER, kind: 'mute' },
      { blocker: THIRD, target: ME, kind: 'block' },
    ]);
    expect((await repo.hiddenAuthorsFor(ME)).sort()).toEqual(
      [OTHER, THIRD].sort(),
    );
  });

  it('never lists an institution account, even if a row somehow names one', async () => {
    const repo = repoWith([
      { blocker: ME, target: INSTITUTION_UUIDS.gobierno, kind: 'block' },
      { blocker: ME, target: OTHER, kind: 'block' },
    ]);
    expect(await repo.hiddenAuthorsFor(ME)).toEqual([OTHER]);
  });

  it('a guest hides nothing', async () => {
    expect(await repoWith([]).hiddenAuthorsFor(undefined)).toEqual([]);
  });

  it('relationBetween reads both directions of the pair', async () => {
    const mine = repoWith([{ blocker: ME, kind: 'mute' }]);
    expect(await mine.relationBetween(ME, OTHER)).toEqual({
      viewerBlocked: false,
      viewerMuted: true,
      blockedYou: false,
    });
    const theirs = repoWith([{ blocker: OTHER, kind: 'block' }]);
    expect(await theirs.relationBetween(ME, OTHER)).toEqual({
      viewerBlocked: false,
      viewerMuted: false,
      blockedYou: true,
    });
  });
});

describe('RookerSafetyService', () => {
  const blocks = {
    userExists: jest.fn(),
    block: jest.fn(),
    mute: jest.fn(),
    remove: jest.fn(),
    hiddenAuthorsFor: jest.fn(),
    relationBetween: jest.fn(),
  };
  const service = new RookerSafetyService(blocks as never);

  beforeEach(() => {
    jest.clearAllMocks();
    blocks.userExists.mockResolvedValue(true);
    blocks.relationBetween.mockResolvedValue({
      viewerBlocked: false,
      viewerMuted: false,
      blockedYou: false,
    });
  });

  it('block stores the block (the repository drops the follows both ways)', async () => {
    await expect(service.block(ME, OTHER)).resolves.toEqual({
      viewerBlocked: true,
      viewerMuted: false,
    });
    expect(blocks.block).toHaveBeenCalledWith(ME, OTHER);
  });

  it('mute stores a mute only', async () => {
    await service.mute(ME, OTHER);
    expect(blocks.mute).toHaveBeenCalledWith(ME, OTHER);
    expect(blocks.block).not.toHaveBeenCalled();
  });

  it('unmute and unblock remove only their own kind', async () => {
    await service.unmute(ME, OTHER);
    expect(blocks.remove).toHaveBeenLastCalledWith(ME, OTHER, 'mute');
    await service.unblock(ME, OTHER);
    expect(blocks.remove).toHaveBeenLastCalledWith(ME, OTHER, 'block');
  });

  it.each(['gobierno', 'liga'] as const)(
    'the %s institution cannot be blocked or muted (400)',
    async (inst) => {
      await expect(
        service.block(ME, INSTITUTION_UUIDS[inst]),
      ).rejects.toMatchObject({ status: 400 });
      await expect(
        service.mute(ME, INSTITUTION_UUIDS[inst]),
      ).rejects.toMatchObject({ status: 400 });
      expect(blocks.block).not.toHaveBeenCalled();
      expect(blocks.mute).not.toHaveBeenCalled();
    },
  );

  it('yourself is 400 and an unknown player is 404', async () => {
    await expect(service.block(ME, ME)).rejects.toMatchObject({ status: 400 });
    blocks.userExists.mockResolvedValue(false);
    await expect(service.mute(ME, OTHER)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('assertNotBlocked: 403 when the other blocked the actor, and when the actor blocked them', async () => {
    blocks.relationBetween.mockResolvedValue({
      viewerBlocked: false,
      viewerMuted: false,
      blockedYou: true,
    });
    await expect(service.assertNotBlocked(ME, OTHER)).rejects.toMatchObject({
      status: 403,
    });
    blocks.relationBetween.mockResolvedValue({
      viewerBlocked: true,
      viewerMuted: false,
      blockedYou: false,
    });
    await expect(service.assertNotBlocked(ME, OTHER)).rejects.toMatchObject({
      status: 403,
    });
  });

  it('assertNotBlocked: a mute does not stop anyone, and your own trino is fine', async () => {
    blocks.relationBetween.mockResolvedValue({
      viewerBlocked: false,
      viewerMuted: true,
      blockedYou: false,
    });
    await expect(service.assertNotBlocked(ME, OTHER)).resolves.toBeUndefined();
    await expect(service.assertNotBlocked(ME, ME)).resolves.toBeUndefined();
  });
});

describe('RookerService applies block and mute', () => {
  const repo = {
    feedParati: jest.fn(),
    hydrate: jest.fn(),
    findPost: jest.fn(),
    findFollow: jest.fn(),
    findReaction: jest.fn(),
    findRetrino: jest.fn(),
    createPost: jest.fn(),
    findPostAny: jest.fn(),
    findReplyIds: jest.fn(),
    findProfileByHandle: jest.fn(),
    profileCounts: jest.fn(),
    trainerStats: jest.fn(),
    resolveVitrina: jest.fn().mockResolvedValue([]),
    findPostIdsByAuthor: jest.fn(),
  };
  const safety = {
    hiddenAuthorsFor: jest.fn(),
    assertNotBlocked: jest.fn(),
    relationBetween: jest.fn(),
  };
  const service = new RookerService(
    repo as never,
    {
      reaction: jest.fn(),
      retrino: jest.fn(),
      reply: jest.fn(),
      follow: jest.fn(),
      mentions: jest.fn(),
    } as never,
    { countPokemon: () => 1 } as never,
    safety as never,
    {} as never,
  );
  const forbidden = Object.assign(new Error('blocked'), { status: 403 });

  beforeEach(() => {
    jest.clearAllMocks();
    safety.hiddenAuthorsFor.mockResolvedValue([OTHER]);
    safety.assertNotBlocked.mockResolvedValue(undefined);
    repo.feedParati.mockResolvedValue([]);
    repo.hydrate.mockResolvedValue([]);
    repo.findReplyIds.mockResolvedValue([]);
    repo.findPost.mockResolvedValue({ id: 5, uuid: OTHER, text: 't' });
  });

  it('the feed asks the data layer to leave the hidden authors out', async () => {
    await service.getFeed('parati', ME, 20, 0);
    expect(repo.feedParati).toHaveBeenCalledWith(21, 0, undefined, [OTHER]);
    expect(safety.hiddenAuthorsFor).toHaveBeenCalledWith(ME);
  });

  it('a muted author’s profile page lists no trinos', async () => {
    repo.findProfileByHandle.mockResolvedValue({ uuid: OTHER, handle: 'o' });
    await expect(
      service.getProfilePosts('o', 'trinos', ME, 20, 0),
    ).resolves.toEqual({ items: [], hasMore: false });
    expect(repo.findPostIdsByAuthor).not.toHaveBeenCalled();
  });

  it('follow, react, retrino and reply are refused when blocked (403)', async () => {
    safety.assertNotBlocked.mockRejectedValue(forbidden);
    repo.findPost.mockResolvedValue({ id: 5, uuid: OTHER, text: 't' });
    await expect(service.follow(ME, OTHER)).rejects.toMatchObject({
      status: 403,
    });
    await expect(service.react(5, ME, 'heart')).rejects.toMatchObject({
      status: 403,
    });
    await expect(service.retrino(5, ME)).rejects.toMatchObject({ status: 403 });
    await expect(
      service.createPost({ uuid: ME, text: 'hola', parentId: 5 } as never),
    ).rejects.toMatchObject({ status: 403 });
    expect(repo.createPost).not.toHaveBeenCalled();
  });

  it('taking your own reaction or retrino back still works after a block (F4)', async () => {
    safety.assertNotBlocked.mockRejectedValue(forbidden);
    repo.findReaction.mockResolvedValue({ type: 'heart' });
    repo.findRetrino.mockResolvedValue({ postId: 5 });
    repo.hydrate.mockResolvedValue([{ id: 5 }]);
    const repoWrites = repo as unknown as Record<string, jest.Mock>;
    repoWrites.deleteReaction = jest.fn();
    repoWrites.deleteRetrino = jest.fn();
    await expect(service.react(5, ME, 'heart')).resolves.toBeDefined();
    await expect(service.retrino(5, ME)).resolves.toBeDefined();
    expect(repoWrites.deleteReaction).toHaveBeenCalledWith(5, ME);
    expect(repoWrites.deleteRetrino).toHaveBeenCalledWith(5, ME);
    // A new or different reaction is still refused.
    await expect(service.react(5, ME, 'fuego')).rejects.toMatchObject({
      status: 403,
    });
  });

  it('the profile carries the viewer’s relation', async () => {
    repo.findProfileByHandle.mockResolvedValue({
      uuid: OTHER,
      username: 'o',
      handle: 'o',
      institution: null,
    });
    repo.profileCounts.mockResolvedValue({});
    repo.trainerStats.mockResolvedValue({});
    repo.findFollow.mockResolvedValue(null);
    safety.relationBetween.mockResolvedValue({
      viewerBlocked: false,
      viewerMuted: true,
      blockedYou: true,
    });
    const view = await service.getProfile('o', ME);
    expect(view).toMatchObject({
      viewerBlocked: false,
      viewerMuted: true,
      blockedYou: true,
    });
  });
});
