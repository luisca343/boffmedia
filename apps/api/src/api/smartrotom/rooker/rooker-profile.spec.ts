import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { sql as dsql } from 'drizzle-orm';
import { MySqlDialect } from 'drizzle-orm/mysql-core';
import { RookerService } from './rooker.service';
import { RookerPollsRepository } from './repositories/rooker-polls.repository';
import { RookerRepository } from './rooker.repository';
import {
  DisplayPrefsDto,
  FollowListQueryDto,
  UpdateProfileDto,
} from './dto/rooker.dto';

const ME = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const OTHER = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';

const noSafety = {
  hiddenAuthorsFor: async () => [] as string[],
  assertNotBlocked: async () => undefined,
  relationBetween: async () => ({
    viewerBlocked: false,
    viewerMuted: false,
    blockedYou: false,
  }),
};

describe('RookerService — Vitrina, profile pin, follow lists, Pantalla (SL8)', () => {
  const repo = {
    findProfileByUuid: jest.fn(),
    findProfileByHandle: jest.fn(),
    findHandleOwner: jest.fn(),
    hasCaughtSpecies: jest.fn(),
    ownedCaughtRegistryIds: jest.fn(),
    upsertProfile: jest.fn(),
    resolveVitrina: jest.fn(),
    profileCounts: jest.fn(),
    trainerStats: jest.fn(),
    findFollow: jest.fn(),
    findPost: jest.fn(),
    setProfilePin: jest.fn(),
    setDisplayPrefs: jest.fn(),
    findFollowList: jest.fn(),
  };
  const pokemonData = { countPokemon: () => 1000 };
  const service = new RookerService(
    repo as never,
    {} as never,
    pokemonData as never,
    noSafety as never,
    {} as never,
  );

  const profileRow = (over: Record<string, unknown> = {}) => ({
    uuid: ME,
    handle: 'ash',
    username: 'Ash',
    displayName: null,
    bio: null,
    link: null,
    partnerPokemonId: null,
    institution: null,
    vitrina: null,
    pinnedPostId: null,
    displayPrefs: null,
    createdAt: new Date(1),
    ...over,
  });

  beforeEach(() => {
    jest.resetAllMocks();
    repo.findProfileByUuid.mockResolvedValue(profileRow());
    repo.findProfileByHandle.mockResolvedValue(profileRow());
    repo.findHandleOwner.mockResolvedValue(ME);
    repo.ownedCaughtRegistryIds.mockImplementation(
      async (_uuid: string, ids: number[]) => ids.filter((i) => i < 100),
    );
    repo.resolveVitrina.mockResolvedValue([]);
    repo.profileCounts.mockResolvedValue({
      posts: 0,
      followers: 0,
      following: 0,
    });
    repo.trainerStats.mockResolvedValue({
      captures: 0,
      shinies: 0,
      battles: 0,
      dexPct: 0,
    });
    repo.findFollow.mockResolvedValue(null);
  });

  describe('Vitrina (updateProfile)', () => {
    it('saves up to eight own caught rows in the chosen order', async () => {
      await service.updateProfile({
        uuid: ME,
        vitrina: [9, 3, 5],
      } as never);
      expect(repo.ownedCaughtRegistryIds).toHaveBeenCalledWith(ME, [9, 3, 5]);
      expect(repo.upsertProfile).toHaveBeenCalledWith(
        ME,
        expect.objectContaining({ vitrina: [9, 3, 5] }),
      );
    });

    it('400 when a registry row is not the caller’s own caught one, and nothing is saved', async () => {
      await expect(
        service.updateProfile({ uuid: ME, vitrina: [1, 500] } as never),
      ).rejects.toMatchObject({ status: 400 });
      expect(repo.upsertProfile).not.toHaveBeenCalled();
    });

    it('400 for a ninth entry', async () => {
      const nine = [1, 2, 3, 4, 5, 6, 7, 8, 9];
      await expect(
        service.updateProfile({ uuid: ME, vitrina: nine } as never),
      ).rejects.toMatchObject({ status: 400 });
      expect(repo.upsertProfile).not.toHaveBeenCalled();
    });

    it('400 for a repeated entry', async () => {
      await expect(
        service.updateProfile({ uuid: ME, vitrina: [4, 4] } as never),
      ).rejects.toMatchObject({ status: 400 });
    });

    it('an empty list clears the choice (stored as NULL)', async () => {
      await service.updateProfile({ uuid: ME, vitrina: [] } as never);
      expect(repo.upsertProfile).toHaveBeenCalledWith(
        ME,
        expect.objectContaining({ vitrina: null }),
      );
    });

    it('leaves the shelf alone when the field is absent', async () => {
      await service.updateProfile({ uuid: ME, bio: 'hi' } as never);
      expect(repo.ownedCaughtRegistryIds).not.toHaveBeenCalled();
      expect(repo.upsertProfile).toHaveBeenCalledWith(
        ME,
        expect.objectContaining({ vitrina: undefined }),
      );
    });

    it('DTO: rejects more than eight, non-integers and zero ids', async () => {
      const bad = async (vitrina: unknown) =>
        (
          await validate(
            plainToInstance(UpdateProfileDto, {
              uuid: ME,
              server: ME,
              vitrina,
            }),
            { whitelist: true },
          )
        ).length;
      expect(await bad([1, 2, 3, 4, 5, 6, 7, 8, 9])).toBeGreaterThan(0);
      expect(await bad(['a'])).toBeGreaterThan(0);
      expect(await bad([0])).toBeGreaterThan(0);
      expect(await bad([1, 2, 3])).toBe(0);
    });
  });

  describe('getProfile', () => {
    it('answers the resolved shelf and the pinned trino id', async () => {
      repo.findProfileByHandle.mockResolvedValue(
        profileRow({ pinnedPostId: 12, vitrina: [3] }),
      );
      const shelf = [
        {
          registryId: 3,
          pokemonId: 25,
          form: 'base',
          palette: 'none',
          shiny: false,
        },
      ];
      repo.resolveVitrina.mockResolvedValue(shelf);
      const view = await service.getProfile('ash', OTHER);
      expect(repo.resolveVitrina).toHaveBeenCalledWith(ME, [3]);
      expect(view.vitrina).toEqual(shelf);
      expect(view.vitrinaCurated).toBe(true);
      expect(view.pinnedPostId).toBe(12);
    });

    it('is not curated when every chosen row is gone and the fallback shows', async () => {
      repo.findProfileByHandle.mockResolvedValue(profileRow({ vitrina: [3] }));
      repo.resolveVitrina.mockResolvedValue([
        {
          registryId: 9,
          pokemonId: 4,
          form: 'base',
          palette: 'none',
          shiny: false,
        },
      ]);
      const view = await service.getProfile('ash', OTHER);
      expect(view.vitrinaCurated).toBe(false);
    });

    it('shows Pantalla only on the player’s own profile', async () => {
      const prefs = {
        style: 'clasico',
        ink: 'azul',
        density: 'compacto',
        reactions: 'solo',
      };
      repo.findProfileByHandle.mockResolvedValue(
        profileRow({ displayPrefs: prefs }),
      );
      expect((await service.getProfile('ash', ME)).displayPrefs).toEqual(prefs);
      expect(await service.getProfile('ash', OTHER)).not.toHaveProperty(
        'displayPrefs',
      );
      expect(await service.getProfile('ash', undefined)).not.toHaveProperty(
        'displayPrefs',
      );
    });

    it('an official account has no shelf', async () => {
      repo.findProfileByHandle.mockResolvedValue(
        profileRow({ institution: 'gobierno' }),
      );
      const view = await service.getProfile('gobierno', undefined);
      expect(view.vitrina).toEqual([]);
      expect(view.vitrinaCurated).toBe(false);
      expect(repo.resolveVitrina).not.toHaveBeenCalled();
    });
  });

  describe('toggleProfilePin', () => {
    const post = (over: Record<string, unknown> = {}) => ({
      id: 7,
      uuid: ME,
      parentId: null,
      ...over,
    });

    it('pins an own trino', async () => {
      repo.findPost.mockResolvedValue(post());
      await expect(service.toggleProfilePin(7, ME)).resolves.toEqual({
        pinnedPostId: 7,
      });
      expect(repo.setProfilePin).toHaveBeenCalledWith(ME, 7);
    });

    it('pinning another replaces the first: one at a time', async () => {
      repo.findProfileByUuid.mockResolvedValue(profileRow({ pinnedPostId: 7 }));
      repo.findPost.mockResolvedValue(post({ id: 9 }));
      await expect(service.toggleProfilePin(9, ME)).resolves.toEqual({
        pinnedPostId: 9,
      });
      expect(repo.setProfilePin).toHaveBeenCalledTimes(1);
      expect(repo.setProfilePin).toHaveBeenCalledWith(ME, 9);
    });

    it('Quitar: the pinned trino toggles off', async () => {
      repo.findProfileByUuid.mockResolvedValue(profileRow({ pinnedPostId: 7 }));
      repo.findPost.mockResolvedValue(post());
      await expect(service.toggleProfilePin(7, ME)).resolves.toEqual({
        pinnedPostId: null,
      });
      expect(repo.setProfilePin).toHaveBeenCalledWith(ME, null);
    });

    it('Quitar still works when the pinned trino was deleted since (S2)', async () => {
      repo.findProfileByUuid.mockResolvedValue(profileRow({ pinnedPostId: 7 }));
      repo.findPost.mockResolvedValue(null);
      await expect(service.toggleProfilePin(7, ME)).resolves.toEqual({
        pinnedPostId: null,
      });
      expect(repo.setProfilePin).toHaveBeenCalledWith(ME, null);
    });

    it('403 for someone else’s trino', async () => {
      repo.findPost.mockResolvedValue(post({ uuid: OTHER }));
      await expect(service.toggleProfilePin(7, ME)).rejects.toMatchObject({
        status: 403,
      });
      expect(repo.setProfilePin).not.toHaveBeenCalled();
    });

    it('404 for a deleted or hidden trino (findPost hides both)', async () => {
      repo.findPost.mockResolvedValue(null);
      await expect(service.toggleProfilePin(7, ME)).rejects.toMatchObject({
        status: 404,
      });
    });

    it('400 for a reply', async () => {
      repo.findPost.mockResolvedValue(post({ parentId: 3 }));
      await expect(service.toggleProfilePin(7, ME)).rejects.toMatchObject({
        status: 400,
      });
    });
  });

  describe('follow lists', () => {
    const item = (uuid: string, isFollowing: boolean) => ({
      uuid,
      username: 'x',
      handle: 'x',
      displayName: null,
      partnerPokemonId: null,
      followers: 0,
      institution: null,
      isVerified: false,
      isFollowing,
    });

    it('pages with hasMore and passes the viewer through for the Seguir state', async () => {
      repo.findFollowList.mockResolvedValue([
        item('u1', true),
        item('u2', false),
        item('u3', false),
      ]);
      const page = await service.getFollowList('followers', 'ash', OTHER, 2, 0);
      expect(repo.findFollowList).toHaveBeenCalledWith(
        'followers',
        ME,
        OTHER,
        [],
        3,
        0,
      );
      expect(page.items.map((i) => i.isFollowing)).toEqual([true, false]);
      expect(page.hasMore).toBe(true);
    });

    it('a guest reads it too (no viewer)', async () => {
      repo.findFollowList.mockResolvedValue([item('u1', false)]);
      const page = await service.getFollowList(
        'following',
        'ash',
        undefined,
        20,
        0,
      );
      expect(repo.findFollowList).toHaveBeenCalledWith(
        'following',
        ME,
        undefined,
        [],
        21,
        0,
      );
      expect(page).toEqual({ items: [item('u1', false)], hasMore: false });
    });

    it('404 for an unknown handle', async () => {
      repo.findProfileByHandle.mockResolvedValue(null);
      await expect(
        service.getFollowList('followers', 'nobody', undefined, 20, 0),
      ).rejects.toMatchObject({ status: 404 });
    });

    it('DTO: limit is bounded', async () => {
      const errors = await validate(
        plainToInstance(FollowListQueryDto, { limit: '500' }),
      );
      expect(errors.length).toBeGreaterThan(0);
    });
  });

  describe('Pantalla (display prefs)', () => {
    const dto = (over: Record<string, unknown> = {}) =>
      plainToInstance(DisplayPrefsDto, {
        server: ME,
        style: 'plumaje',
        ink: 'menta',
        density: 'compacto',
        reactions: 'solo',
        ...over,
      });

    it('stores the four values on the account', async () => {
      await expect(service.setDisplayPrefs(ME, dto())).resolves.toEqual({
        style: 'plumaje',
        ink: 'menta',
        density: 'compacto',
        reactions: 'solo',
      });
      expect(repo.setDisplayPrefs).toHaveBeenCalledWith(ME, {
        style: 'plumaje',
        ink: 'menta',
        density: 'compacto',
        reactions: 'solo',
      });
    });

    it('404 when the player has no profile yet', async () => {
      repo.findProfileByUuid.mockResolvedValue(null);
      await expect(service.setDisplayPrefs(ME, dto())).rejects.toMatchObject({
        status: 404,
      });
    });

    it('DTO: valid values pass, anything outside each set fails, none may be missing', async () => {
      expect(await validate(dto())).toEqual([]);
      for (const bad of [
        { style: 'neon' },
        { ink: 'verde' },
        { density: 'enorme' },
        { reactions: 'tres' },
        { ink: undefined },
      ]) {
        expect((await validate(dto(bad))).length).toBeGreaterThan(0);
      }
    });
  });

  describe('profile trinos order (D20)', () => {
    it('leads with the profile’s pinned trino, then newest first', async () => {
      const { sql } = captureAuthorPostsQuery();
      expect(sql).toContain('`rotom_rooker_profiles`.`pinned_post_id`');
      expect(sql).toMatch(
        /<=>.* desc, `rotom_rooker_posts`\.`created_at` desc/i,
      );
      expect(sql).not.toContain('`rotom_rooker_posts`.`pinned` desc');
    });
  });
});

/** Runs findPostIdsByAuthor against a fake drizzle db and returns the SQL it built. */
function captureAuthorPostsQuery() {
  const dialect = new MySqlDialect();
  let built = '';
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  chain.select = self;
  chain.from = self;
  chain.where = self;
  chain.orderBy = (...parts: never[]) => {
    built = dialect.sqlToQuery(dsql.join(parts, dsql`, `)).sql;
    return chain;
  };
  chain.limit = self;
  chain.offset = () => Promise.resolve([]);
  const repo = new RookerRepository(
    chain as never,
    new RookerPollsRepository(chain as never),
    {} as never,
  );
  void repo.findPostIdsByAuthor(ME, null, false, 20, 0);
  return { sql: built };
}
