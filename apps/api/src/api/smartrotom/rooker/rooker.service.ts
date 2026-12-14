import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { RookerRepository } from './rooker.repository';
import { RookerSafetyService } from './services/rooker-safety.service';
import { RookerNotifyService } from './services/rooker-notify.service';
import { RookerPollsService } from './services/rooker-polls.service';
import { PokemonDataManagementService } from '../pokemon/services/pokemon-data-management.service';
import {
  CreatePostDto,
  DisplayPrefsDto,
  HANDLE_REGEX,
  UpdateProfileDto,
} from './dto/rooker.dto';
import {
  FeedRow,
  FollowListItem,
  PostAuthor,
  PostView,
  ProfileView,
  RookerInboxFilter,
  RookerPostPlace,
  RookerPostType,
  RookerDisplayPrefs,
  RookerReactionType,
  SearchResult,
  SuggestionItem,
  TrendItem,
  VITRINA_MAX,
} from './types/rooker.types';
import { baseHandle, handleCandidates } from './handle';
import {
  INSTITUTION_UUIDS,
  institutionOfUuid,
  institutionsHeldBy,
} from './institutions';

const MAX_HASHTAGS_PER_POST = 10;
const MAX_REPLIES = 100;

/**
 * How many handles ensureProfile() will try before giving up. Each one is a round trip,
 * and needing more than this means a genuinely pathological pile-up on one base name —
 * at which point failing and logging beats hammering the database.
 */
const MAX_HANDLE_ATTEMPTS = 25;

@Injectable()
export class RookerService {
  private readonly logger = new Logger(RookerService.name);

  constructor(
    private readonly repo: RookerRepository,
    private readonly notify: RookerNotifyService,
    private readonly pokemonData: PokemonDataManagementService,
    private readonly safety: RookerSafetyService,
    private readonly polls: RookerPollsService,
  ) {}

  // ==================== FEEDS ====================

  async getFeed(
    tab: 'parati' | 'siguiendo',
    viewer: string | undefined,
    limit: number,
    offset: number,
    type?: 'capture' | 'battle' | 'media',
  ): Promise<{ items: PostView[]; hasMore: boolean }> {
    let rows: FeedRow[];
    let hasMore: boolean;
    // Muted and blocked players (and whoever blocked the viewer) never surface.
    const hidden = await this.safety.hiddenAuthorsFor(viewer);

    if (tab === 'siguiendo') {
      if (!viewer) {
        // "siguiendo" without a viewer has no meaning — an empty timeline, not an error.
        return { items: [], hasMore: false };
      }
      const followees = (await this.repo.findFollowees(viewer)).filter(
        (uuid) => !hidden.includes(uuid),
      );
      const window = offset + limit + 1;
      const candidates = await this.repo.feedSiguiendoCandidates(
        followees,
        window,
        type,
        hidden,
      );

      // A post can surface twice (authored by one followee, retrinoed by another).
      // Keep the most recent surfacing, preferring the original over the retrino.
      const best = new Map<number, FeedRow>();
      for (const c of candidates) {
        const prev = best.get(c.postId);
        if (!prev) {
          best.set(c.postId, c);
          continue;
        }
        const prevIsOriginal = prev.retrinoByUuid === null;
        const curIsOriginal = c.retrinoByUuid === null;
        if (curIsOriginal && !prevIsOriginal) best.set(c.postId, c);
        else if (
          curIsOriginal === prevIsOriginal &&
          c.surfacedAt > prev.surfacedAt
        ) {
          best.set(c.postId, c);
        }
      }

      const merged = [...best.values()].sort(
        (a, b) => b.surfacedAt.getTime() - a.surfacedAt.getTime(),
      );
      rows = merged.slice(offset, offset + limit);
      hasMore = merged.length > offset + limit;
    } else {
      rows = await this.repo.feedParati(limit + 1, offset, type, hidden);
      hasMore = rows.length > limit;
      rows = rows.slice(0, limit);
    }

    const items = await this.repo.hydrate(rows, viewer);
    return { items, hasMore };
  }

  async getThread(
    id: number,
    viewer?: string,
  ): Promise<{ post: PostView | null; deleted: boolean; replies: PostView[] }> {
    const post = await this.repo.findPostAny(id);
    if (!post) throw new NotFoundException(`Trino ${id} not found`);

    // A deleted trino whose replies survive stays a thread root as a tombstone (post null,
    // deleted true) so those replies keep their context; with no replies left it is a 404.
    if (post.deletedAt) {
      if (!(await this.repo.hasVisibleReplies(id))) {
        throw new NotFoundException(`Trino ${id} not found`);
      }
      const replyRows = await this.repo.findReplyIds(
        id,
        MAX_REPLIES,
        await this.safety.hiddenAuthorsFor(viewer),
      );
      return {
        post: null,
        deleted: true,
        replies: await this.repo.hydrate(replyRows, viewer),
      };
    }

    const replyRows = await this.repo.findReplyIds(
      id,
      MAX_REPLIES,
      await this.safety.hiddenAuthorsFor(viewer),
    );

    const [postViews, replies] = await Promise.all([
      this.repo.hydrate(
        [
          {
            postId: id,
            surfacedAt: post.createdAt ?? new Date(0),
            retrinoByUuid: null,
          },
        ],
        viewer,
      ),
      this.repo.hydrate(replyRows, viewer),
    ]);

    return { post: postViews[0], deleted: false, replies };
  }

  /**
   * «N trinos nuevos»: how many top-level, non-pinned trinos newer than `since` are on the
   * tab. Anonymous readers have no "siguiendo", so that tab reads as zero for them.
   */
  async getNewSince(
    since: number,
    tab: 'parati' | 'siguiendo',
    viewer: string | undefined,
    type?: RookerPostType,
  ): Promise<{ count: number; authors: PostAuthor[] }> {
    let followees: string[] = [];
    if (tab === 'siguiendo') {
      if (!viewer) return { count: 0, authors: [] };
      followees = await this.repo.findFollowees(viewer);
    }
    return this.repo.countNewerThan(
      since,
      tab,
      type,
      followees,
      await this.safety.hiddenAuthorsFor(viewer),
    );
  }

  // ==================== POSTS ====================

  /**
   * `dto.uuid` is the session actor (the controller overwrites it). `roles` are the session's
   * roles: an in-game principal carries none, so it can never publish as an institution.
   */
  async createPost(
    dto: CreatePostDto,
    roles: readonly string[] = [],
  ): Promise<PostView> {
    // A Foto (mediaUrl) is always a media trino: the one-attachment rule already refuses a photo
    // next to a capture or a battle, so a client-sent type cannot relabel it.
    const type: RookerPostType = dto.mediaUrl
      ? 'media'
      : dto.type && dto.type !== 'text'
        ? dto.type
        : 'text';

    // The role check lives HERE, not in the client: the web only hides the control.
    let authorUuid = dto.uuid;
    if (dto.asInstitution) {
      if (!institutionsHeldBy(roles).includes(dto.asInstitution)) {
        throw new ForbiddenException(
          'You do not hold the role to publish as this institution',
        );
      }
      authorUuid = INSTITUTION_UUIDS[dto.asInstitution];
      const account = await this.repo.findProfileByUuid(authorUuid);
      if (account?.institution !== dto.asInstitution) {
        throw new ConflictException(
          `The ${dto.asInstitution} institution account is not seeded yet`,
        );
      }
    }

    // A quote counts as content (Citar with no comment is allowed); a poll does not, because
    // its text is the question.
    if (
      !dto.text &&
      !dto.mediaUrl &&
      !dto.captureId &&
      !dto.replayId &&
      !dto.quoteId &&
      !dto.place
    ) {
      throw new BadRequestException(
        'A trino needs at least one of: text, mediaUrl, place, captureId, replayId, quoteId',
      );
    }
    if (dto.poll && !dto.text) {
      throw new BadRequestException(
        'A poll needs its question as the trino text',
      );
    }

    // One attachment per trino: a photo, a place, a capture, a battle or a poll. A quote is not
    // an attachment and may sit next to one.
    const attachments = [
      dto.mediaUrl,
      dto.place,
      dto.captureId,
      dto.replayId,
      dto.poll,
    ].filter((a) => a !== undefined && a !== null && a !== '');
    if (attachments.length > 1) {
      throw new BadRequestException('A trino carries at most one attachment');
    }
    const poll = dto.poll ? this.polls.validate(dto.poll) : null;

    let quote = null;
    if (dto.quoteId !== undefined && dto.quoteId !== null) {
      // A deleted or hidden trino cannot be quoted: findPost applies both filters.
      quote = await this.repo.findPost(dto.quoteId);
      if (!quote) {
        throw new NotFoundException(`Quoted trino ${dto.quoteId} not found`);
      }
      await this.safety.assertNotBlocked(dto.uuid, quote.uuid);
    }

    let parent = null;
    if (dto.parentId !== undefined && dto.parentId !== null) {
      parent = await this.repo.findPost(dto.parentId);
      if (!parent) {
        throw new NotFoundException(`Parent trino ${dto.parentId} not found`);
      }
      // A blocked player cannot reply to the blocker (either direction is refused).
      await this.safety.assertNotBlocked(dto.uuid, parent.uuid);
    }

    const id = await this.repo.createPost({
      uuid: authorUuid,
      text: dto.text ?? null,
      type,
      parentId: dto.parentId ?? null,
      mediaUrl: dto.mediaUrl ?? null,
      place: dto.place ? this.cleanPlace(dto.place) : null,
      captureId: dto.captureId ?? null,
      replayId: dto.replayId ?? null,
      quoteId: quote?.id ?? null,
    });
    if (poll) {
      // Two writes: if the poll cannot be stored, take the trino back down rather than leave the
      // question standing as a plain trino the author never meant to publish.
      try {
        await this.polls.create(id, poll);
      } catch (err) {
        await this.repo.softDelete(id);
        throw err;
      }
    }

    const tags = this.parseHashtags(dto.text);
    if (tags.length > 0) await this.repo.insertHashtags(id, tags);

    // A reply that also @mentions the parent's author notifies them once, as a reply.
    if (parent) await this.notify.reply(parent.uuid, id, dto.text, authorUuid);
    await this.notify.mentions(
      dto.text,
      id,
      authorUuid,
      parent ? [parent.uuid] : [],
    );

    const views = await this.repo.hydrate(
      [{ postId: id, surfacedAt: new Date(), retrinoByUuid: null }],
      dto.uuid,
    );
    return views[0];
  }

  /** Stores only the five known fields, with a blank name dropped. */
  private cleanPlace(
    place: NonNullable<CreatePostDto['place']>,
  ): RookerPostPlace {
    const name = place.name?.trim();
    return {
      ...(name ? { name } : {}),
      dimension: place.dimension,
      x: place.x,
      y: place.y,
      z: place.z,
    };
  }

  /**
   * Fijar en el nido / Quitar de lo alto: toggles `pinned` on a trino authored by an
   * institution the session holds the role for. 403 for any other trino or any other caller
   * (a plain player, the in-game principal with no roles).
   */
  async togglePin(
    id: number,
    uuid: string,
    roles: readonly string[] = [],
  ): Promise<PostView> {
    const post = await this.repo.findPost(id);
    if (!post) throw new NotFoundException(`Trino ${id} not found`);

    const institution = institutionOfUuid(post.uuid);
    if (!institution || !institutionsHeldBy(roles).includes(institution)) {
      throw new ForbiddenException(
        'Only staff of the institution can pin its trinos',
      );
    }
    if (post.parentId !== null) {
      throw new BadRequestException('A reply cannot be pinned');
    }

    await this.repo.setPinned(id, !post.pinned);
    this.logStaffAction(post.pinned ? 'unpin' : 'pin', id, uuid, post.uuid);
    return this.reload(id, uuid);
  }

  async deletePost(
    id: number,
    uuid: string,
    roles: readonly string[] = [],
  ): Promise<{ ok: true; id: number }> {
    const post = await this.repo.findPost(id);
    if (!post) throw new NotFoundException(`Trino ${id} not found`);
    if (!this.canManage(post.uuid, uuid, roles)) {
      throw new ForbiddenException('Only the author can delete this trino');
    }
    await this.repo.softDelete(id);
    this.logStaffAction('delete', id, uuid, post.uuid);
    return { ok: true, id };
  }

  /**
   * Undo a delete. Author only (or staff of the institution that authored it), no time limit
   * (OQ9); the web offers it only in the Deshacer toast. Restoring a trino that is not deleted
   * is a no-op that still answers with the trino.
   */
  async restorePost(
    id: number,
    uuid: string,
    roles: readonly string[] = [],
  ): Promise<PostView> {
    const post = await this.repo.findPostAny(id);
    if (!post) throw new NotFoundException(`Trino ${id} not found`);
    if (!this.canManage(post.uuid, uuid, roles)) {
      throw new ForbiddenException('Only the author can restore this trino');
    }
    if (post.deletedAt) {
      await this.repo.restore(id);
      this.logStaffAction('restore', id, uuid, post.uuid);
    }
    return this.reload(id, uuid);
  }

  // ==================== INTERACTIONS ====================

  async react(
    id: number,
    uuid: string,
    type: RookerReactionType,
  ): Promise<PostView> {
    const post = await this.repo.findPost(id);
    if (!post) throw new NotFoundException(`Trino ${id} not found`);

    const existing = await this.repo.findReaction(id, uuid);

    if (existing && existing.type === type) {
      // Same reaction again → toggle OFF. Taking your own reaction back is never refused,
      // even after a block either way (F4).
      await this.repo.deleteReaction(id, uuid);
    } else {
      await this.safety.assertNotBlocked(uuid, post.uuid);
      // No reaction, or a different one → upsert (the composite PK replaces it).
      await this.repo.upsertReaction(id, uuid, type);
      await this.notify.reaction(post, uuid);
    }

    return this.reload(id, uuid);
  }

  async retrino(id: number, uuid: string): Promise<PostView> {
    const post = await this.repo.findPost(id);
    if (!post) throw new NotFoundException(`Trino ${id} not found`);

    const existing = await this.repo.findRetrino(id, uuid);
    if (existing) {
      // Undoing is never refused after a block.
      await this.repo.deleteRetrino(id, uuid);
    } else {
      await this.safety.assertNotBlocked(uuid, post.uuid);
      await this.repo.insertRetrino(id, uuid);
      await this.notify.retrino(post, uuid);
    }

    return this.reload(id, uuid);
  }

  /** One final vote in a trino's poll; answers with the trino re-hydrated for the voter. */
  async vote(id: number, uuid: string, option: number): Promise<PostView> {
    const post = await this.repo.findPost(id);
    if (!post) throw new NotFoundException(`Trino ${id} not found`);
    await this.safety.assertNotBlocked(uuid, post.uuid);
    await this.polls.vote(id, uuid, option);
    return this.reload(id, uuid);
  }

  async bookmark(id: number, uuid: string): Promise<PostView> {
    const post = await this.repo.findPost(id);
    if (!post) throw new NotFoundException(`Trino ${id} not found`);

    const existing = await this.repo.findBookmark(id, uuid);
    if (existing) await this.repo.deleteBookmark(id, uuid);
    else await this.repo.insertBookmark(id, uuid);

    // Bookmarks are private — never notify the author.
    return this.reload(id, uuid);
  }

  async follow(
    uuid: string,
    targetUuid: string,
  ): Promise<{ following: boolean; followers: number }> {
    if (uuid === targetUuid) {
      throw new BadRequestException('You cannot follow yourself');
    }
    await this.safety.assertNotBlocked(uuid, targetUuid);

    const existing = await this.repo.findFollow(uuid, targetUuid);
    let following: boolean;

    if (existing) {
      await this.repo.deleteFollow(uuid, targetUuid);
      following = false;
    } else {
      await this.repo.insertFollow(uuid, targetUuid);
      following = true;
      await this.notify.follow(targetUuid, uuid);
    }

    const followers = await this.repo.countFollowers(targetUuid);
    return { following, followers };
  }

  // ==================== PROFILES ====================

  /**
   * The signed-in trainer's own profile, resolved from their uuid.
   *
   * Every other profile route is addressed by handle — that is the identity players
   * see and link to. But the client only ever knows its own *uuid* (that is what the
   * session carries), and it needs the handle to render its own nav chip and to link
   * to its own page. Deriving the handle client-side from the username is not safe:
   * the seeder deduplicates collisions with a numeric suffix, so the two can differ.
   */
  async getMe(uuid: string): Promise<ProfileView | null> {
    const profile = await this.repo.findProfileByUuid(uuid);
    if (!profile) return null;
    return this.getProfile(profile.handle, uuid);
  }

  /**
   * Give a player a profile if they do not have one, deriving the handle from their
   * username. Idempotent — an existing profile is returned untouched, never renamed.
   *
   * Called when a SmartRotom user is created, because a player without a profile is in a
   * dead end rather than merely incomplete: the composer is hidden, their profile page
   * 404s for everyone, and the only route to the "edit profile" form is their own profile
   * page — so they cannot create one themselves.
   *
   * Returns the handle, or null if every candidate it was willing to try was taken.
   */
  async ensureProfile(uuid: string, username: string): Promise<string | null> {
    const existing = await this.repo.findProfileByUuid(uuid);
    if (existing) return existing.handle;

    const base = baseHandle(username);
    let attempts = 0;

    for (const candidate of handleCandidates(base)) {
      if (++attempts > MAX_HANDLE_ATTEMPTS) break;

      // Cheap pre-check: skips a doomed insert for the common case of a handle that is
      // simply already taken. It is not the guarantee — the unique index below is.
      if (await this.repo.findHandleOwner(candidate)) continue;

      try {
        await this.repo.insertProfile(uuid, candidate, username);
        return candidate;
      } catch (error: any) {
        // Two players registering at once can both clear the pre-check and race for the
        // same handle. The loser takes the next candidate rather than failing.
        if (error?.code === 'ER_DUP_ENTRY') continue;
        throw error;
      }
    }

    return null;
  }

  async getProfile(handle: string, viewer?: string): Promise<ProfileView> {
    const profile = await this.repo.findProfileByHandle(handle);
    if (!profile) throw new NotFoundException(`Profile @${handle} not found`);

    const totalSpecies = this.pokemonData.countPokemon();
    const official = profile.institution !== null;

    const [counts, stats, follow, relation, vitrina] = await Promise.all([
      this.repo.profileCounts(profile.uuid),
      this.repo.trainerStats(profile.uuid, totalSpecies),
      viewer
        ? this.repo.findFollow(viewer, profile.uuid)
        : Promise.resolve(null),
      viewer && viewer !== profile.uuid
        ? this.safety.relationBetween(viewer, profile.uuid)
        : Promise.resolve(null),
      // An institution is not a trainer: it has no shelf.
      official
        ? Promise.resolve([])
        : this.repo.resolveVitrina(profile.uuid, profile.vitrina),
    ]);

    return {
      uuid: profile.uuid,
      username: profile.username,
      handle: profile.handle,
      displayName: profile.displayName ?? null,
      bio: profile.bio ?? null,
      link: profile.link ?? null,
      partnerPokemonId: profile.partnerPokemonId ?? null,
      institution: profile.institution ?? null,
      isVerified: profile.institution !== null,
      createdAt: profile.createdAt ?? null,
      vitrina,
      // Curated only while at least one chosen row still shows: when every chosen row is gone
      // the shelf is the newest-eight fallback, and the picker must not seed it as a choice.
      vitrinaCurated:
        !official &&
        vitrina.some((v) => profile.vitrina?.includes(v.registryId) ?? false),
      pinnedPostId: profile.pinnedPostId ?? null,
      // Pantalla is the player's own business: it rides only on their own profile.
      ...(viewer === profile.uuid
        ? { displayPrefs: profile.displayPrefs ?? null }
        : {}),
      counts,
      stats,
      isFollowedByMe: follow !== null,
      viewerBlocked: relation?.viewerBlocked ?? false,
      viewerMuted: relation?.viewerMuted ?? false,
      blockedYou: relation?.blockedYou ?? false,
    };
  }

  async updateProfile(dto: UpdateProfileDto): Promise<ProfileView> {
    const existing = await this.repo.findProfileByUuid(dto.uuid);

    const handle = dto.handle ?? existing?.handle;
    if (!handle) {
      throw new BadRequestException(
        'handle is required when creating a profile',
      );
    }
    if (!HANDLE_REGEX.test(handle)) {
      throw new BadRequestException('handle must match ^[a-z0-9_]{3,32}$');
    }

    const owner = await this.repo.findHandleOwner(handle);
    if (owner && owner !== dto.uuid) {
      throw new ConflictException(`Handle @${handle} is already taken`);
    }

    // The partner pokémon has to be one they actually caught.
    if (dto.partnerPokemonId !== undefined && dto.partnerPokemonId !== null) {
      const caught = await this.repo.hasCaughtSpecies(
        dto.uuid,
        dto.partnerPokemonId,
      );
      if (!caught) {
        throw new BadRequestException(
          `Pokémon ${dto.partnerPokemonId} is not in your pokédex as caught`,
        );
      }
    }

    // The Vitrina: up to eight DIFFERENT registry rows that are the owner's own captures.
    // An empty list clears the choice (the shelf goes back to the newest captures).
    let vitrina: number[] | null | undefined;
    if (dto.vitrina !== undefined) {
      const ids = dto.vitrina;
      if (ids.length > VITRINA_MAX || new Set(ids).size !== ids.length) {
        throw new BadRequestException(
          `The Vitrina holds up to ${VITRINA_MAX} different pokémon`,
        );
      }
      const owned = await this.repo.ownedCaughtRegistryIds(dto.uuid, ids);
      if (owned.length !== ids.length) {
        throw new BadRequestException(
          'Every Vitrina entry must be a pokémon you caught',
        );
      }
      vitrina = ids.length > 0 ? ids : null;
    }

    await this.repo.upsertProfile(dto.uuid, {
      handle,
      displayName: dto.displayName,
      bio: dto.bio,
      link: dto.link,
      partnerPokemonId: dto.partnerPokemonId,
      vitrina,
    });

    return this.getProfile(handle, dto.uuid);
  }

  /**
   * Fijar en tu perfil / Quitar: pins one of the caller's own trinos to the top of their
   * profile, or unpins it when it already is the pinned one. One column, so only one at a
   * time: pinning another replaces it. Someone else's trino is 403; only a top-level trino
   * can be pinned (replies are not on the profile's Trinos tab).
   */
  async toggleProfilePin(
    id: number,
    uuid: string,
  ): Promise<{ pinnedPostId: number | null }> {
    const profile = await this.repo.findProfileByUuid(uuid);
    // Unpinning what is pinned always works, even when that trino was deleted since (S2): the
    // pin is the player's own row, so there is nothing of the trino to protect.
    if (profile?.pinnedPostId === id) {
      await this.repo.setProfilePin(uuid, null);
      return { pinnedPostId: null };
    }
    const post = await this.repo.findPost(id);
    if (!post) throw new NotFoundException(`Trino ${id} not found`);
    if (post.uuid !== uuid) {
      throw new ForbiddenException('You can only pin your own trinos');
    }
    if (post.parentId !== null) {
      throw new BadRequestException('A reply cannot be pinned to a profile');
    }
    if (!profile) throw new NotFoundException('You have no Rooker profile yet');

    const pinnedPostId = id;
    await this.repo.setProfilePin(uuid, pinnedPostId);
    return { pinnedPostId };
  }

  /** Pantalla, stored on the account (PATCH rooker/profile/display). Needs a profile row. */
  async setDisplayPrefs(
    uuid: string,
    dto: DisplayPrefsDto,
  ): Promise<RookerDisplayPrefs> {
    const profile = await this.repo.findProfileByUuid(uuid);
    if (!profile) throw new NotFoundException('You have no Rooker profile yet');
    const prefs: RookerDisplayPrefs = {
      style: dto.style,
      ink: dto.ink,
      density: dto.density,
      reactions: dto.reactions,
    };
    await this.repo.setDisplayPrefs(uuid, prefs);
    return prefs;
  }

  /**
   * Seguidores / Siguiendo of a profile, newest first, each row carrying the VIEWER's follow
   * state (a guest follows nobody). Public like the profile itself; muted and blocked players
   * are left out of the viewer's pages.
   */
  async getFollowList(
    kind: 'followers' | 'following',
    handle: string,
    viewer: string | undefined,
    limit: number,
    offset: number,
  ): Promise<{ items: FollowListItem[]; hasMore: boolean }> {
    const profile = await this.repo.findProfileByHandle(handle);
    if (!profile) throw new NotFoundException(`Profile @${handle} not found`);
    const hidden = await this.safety.hiddenAuthorsFor(viewer);
    const rows = await this.repo.findFollowList(
      kind,
      profile.uuid,
      viewer,
      hidden,
      limit + 1,
      offset,
    );
    return { items: rows.slice(0, limit), hasMore: rows.length > limit };
  }

  async getProfilePosts(
    handle: string,
    tab: 'trinos' | 'capturas' | 'combates' | 'media',
    viewer: string | undefined,
    limit: number,
    offset: number,
  ): Promise<{ items: PostView[]; hasMore: boolean }> {
    const profile = await this.repo.findProfileByHandle(handle);
    if (!profile) throw new NotFoundException(`Profile @${handle} not found`);

    let types: RookerPostType[] | null = null;
    let mediaOnly = false;

    if (tab === 'capturas') types = ['capture'];
    else if (tab === 'combates') types = ['battle'];
    else if (tab === 'media') mediaOnly = true;
    // 'trinos' → everything the user posted, unfiltered.

    // A muted or blocked player's page shows no trinos (the profile says why).
    const hidden = await this.safety.hiddenAuthorsFor(viewer);
    if (hidden.includes(profile.uuid)) return { items: [], hasMore: false };

    const rows = await this.repo.findPostIdsByAuthor(
      profile.uuid,
      types,
      mediaOnly,
      limit + 1,
      offset,
    );
    const hasMore = rows.length > limit;
    const items = await this.repo.hydrate(rows.slice(0, limit), viewer);
    return { items, hasMore };
  }

  // ==================== DISCOVERY ====================

  async getTrends(limit: number): Promise<{ items: TrendItem[] }> {
    return { items: await this.repo.trends(limit) };
  }

  async getSuggestions(
    viewer: string | undefined,
    limit: number,
  ): Promise<{ items: SuggestionItem[] }> {
    return {
      items: await this.repo.suggestions(
        viewer,
        limit,
        await this.safety.hiddenAuthorsFor(viewer),
      ),
    };
  }

  async search(term: string, viewer?: string): Promise<SearchResult> {
    const clean = term.replace(/^#/, '').trim();
    if (clean.length === 0) return { users: [], posts: [], tags: [] };

    const hidden = await this.safety.hiddenAuthorsFor(viewer);
    const [users, postRows, tags] = await Promise.all([
      this.repo.searchUsers(clean, 10, hidden, viewer),
      this.repo.searchPostIds(clean, 20, hidden),
      this.repo.searchTags(clean.toLowerCase(), 10),
    ]);

    const posts = await this.repo.hydrate(postRows, viewer);
    return { users, posts, tags };
  }

  // ==================== NOTIFICATIONS / BOOKMARKS ====================

  async getNotifications(
    uuid: string,
    filter: RookerInboxFilter,
    limit: number,
    offset: number,
  ) {
    return this.notify.inbox(uuid, filter, limit, offset);
  }

  async markNotificationsRead(uuid: string, ids?: number[]): Promise<void> {
    await this.notify.markRead(uuid, ids);
  }

  async getBookmarks(
    uuid: string,
    limit: number,
    offset: number,
  ): Promise<{ items: PostView[]; hasMore: boolean }> {
    const rows = await this.repo.findBookmarkedPostIds(uuid, limit + 1, offset);
    const hasMore = rows.length > limit;
    const items = await this.repo.hydrate(rows.slice(0, limit), uuid);
    return { items, hasMore };
  }

  // ==================== HELPERS ====================

  // #tags are parsed out of the text on create; the hashtags table is a derived
  // index, never an input. Lowercased so trends group case-insensitively.
  private parseHashtags(text?: string | null): string[] {
    if (!text) return [];
    const matches = text.matchAll(/#([\p{L}\p{N}_]{1,64})/gu);
    const tags = new Set<string>();
    for (const m of matches) {
      tags.add(m[1].toLowerCase().slice(0, 64));
      if (tags.size >= MAX_HASHTAGS_PER_POST) break;
    }
    return [...tags];
  }

  /**
   * S3: one log line when staff act on an institution's trino, so «who unpinned that notice»
   * has an answer (the author column only says the institution). Nothing is stored.
   */
  private logStaffAction(
    action: 'pin' | 'unpin' | 'delete' | 'restore',
    postId: number,
    actorUuid: string,
    authorUuid: string,
  ): void {
    const institution = institutionOfUuid(authorUuid);
    if (!institution || actorUuid === authorUuid) return;
    this.logger.log(
      `rooker.institution.${action} post=${postId} institution=${institution} actor=${actorUuid}`,
    );
  }

  /**
   * Who may delete or restore a trino: its author or, for a trino an institution account
   * authored, a session holding that institution's role (owner decision 2026-12-14). Nobody
   * signs in as an institution, so without the role path its trinos could never be removed.
   */
  private canManage(
    authorUuid: string,
    actorUuid: string,
    roles: readonly string[],
  ): boolean {
    if (authorUuid === actorUuid) return true;
    const institution = institutionOfUuid(authorUuid);
    return (
      institution !== null && institutionsHeldBy(roles).includes(institution)
    );
  }

  private async reload(id: number, viewer: string): Promise<PostView> {
    const views = await this.repo.hydrate(
      [{ postId: id, surfacedAt: new Date(), retrinoByUuid: null }],
      viewer,
    );
    return views[0];
  }
}
