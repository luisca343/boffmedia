import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import {
  and,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  like,
  ne,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { rotomReplays, rotomUsers } from '@/_db/schema/SmartRotom';
import { pokedexRegistry } from '@/_db/schema/SmartRotomPokedex';
import {
  rookerBookmarks,
  rookerFollows,
  rookerHashtags,
  rookerPosts,
  rookerProfiles,
  rookerReactions,
  rookerRetrinos,
  NewRookerPost,
  RookerDisplayPrefs,
  RookerProfile,
} from '@/_db/schema/SmartRotomRooker';
import {
  emptyReactionCounts,
  FeedRow,
  FollowListItem,
  PostAuthor,
  PostView,
  ProfileCounts,
  ReactionCounts,
  RookerPostType,
  RookerReactionType,
  SearchUserItem,
  SuggestionItem,
  TrainerStats,
  TrendItem,
  VITRINA_MAX,
  PostPoll,
  PostQuote,
  VitrinaEntry,
} from './types/rooker.types';
import { notHidden } from '@api/boffmedia/moderation/content-registry';
import { RookerPollsRepository } from './repositories/rooker-polls.repository';
import { RookerBlocksRepository } from './repositories/rooker-blocks.repository';

const TRENDS_WINDOW_DAYS = 7;

/**
 * Soft delete (D13): a trino with `deleted_at` set is invisible to every read. Sits next to
 * `notHidden()` (the moderator hide) and is added to every query that reads trinos, so a page
 * is never short a row that `hydrate` would drop afterwards. Only `findPostAny` skips it.
 */
export const notDeleted = () => isNull(rookerPosts.deletedAt);

/**
 * Safety (SL6): drops trinos written by the players a viewer muted or blocked (and the players
 * who blocked them). Added next to `notDeleted()` in every query that lists trinos, so a page is
 * not short a row that a later filter would drop. Empty list = no condition.
 */
const notByAuthors = (excludeAuthors: string[]) =>
  excludeAuthors.length > 0
    ? notInArray(rookerPosts.uuid, excludeAuthors)
    : undefined;

@Injectable()
export class RookerRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
    private readonly polls: RookerPollsRepository,
    private readonly blocks: RookerBlocksRepository,
  ) {}

  // ==================== POSTS ====================

  async findPost(id: number) {
    const rows = await this.db
      .select()
      .from(rookerPosts)
      .where(
        and(eq(rookerPosts.id, id), notHidden(rookerPosts.id), notDeleted()),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  /** Like {@link findPost} but also returns a soft-deleted trino (restore, tombstone). */
  async findPostAny(id: number) {
    const rows = await this.db
      .select()
      .from(rookerPosts)
      .where(and(eq(rookerPosts.id, id), notHidden(rookerPosts.id)))
      .limit(1);
    return rows[0] ?? null;
  }

  /** True when the trino has at least one reply a reader can still see. */
  async hasVisibleReplies(id: number): Promise<boolean> {
    const rows = await this.db
      .select({ id: rookerPosts.id })
      .from(rookerPosts)
      .where(
        and(
          eq(rookerPosts.parentId, id),
          notHidden(rookerPosts.id),
          notDeleted(),
        ),
      )
      .limit(1);
    return rows.length > 0;
  }

  async createPost(data: NewRookerPost): Promise<number> {
    const [res] = await this.db.insert(rookerPosts).values(data).$returningId();
    return res.id;
  }

  // Soft delete: the row, its replies (parent_id kept), reactions, retrinos and bookmarks stay,
  // so a restore brings back exactly what was there.
  async softDelete(id: number): Promise<void> {
    await this.db
      .update(rookerPosts)
      .set({ deletedAt: new Date() })
      .where(and(eq(rookerPosts.id, id), notDeleted()));
  }

  /** Pin or unpin a trino at the top of the nido (and its author's profile). */
  async setPinned(id: number, pinned: boolean): Promise<void> {
    await this.db
      .update(rookerPosts)
      .set({ pinned })
      .where(eq(rookerPosts.id, id));
  }

  async restore(id: number): Promise<void> {
    await this.db
      .update(rookerPosts)
      .set({ deletedAt: null })
      .where(eq(rookerPosts.id, id));
  }

  async insertHashtags(postId: number, tags: string[]): Promise<void> {
    if (tags.length === 0) return;
    await this.db
      .insert(rookerHashtags)
      .values(tags.map((tag) => ({ postId, tag })))
      .onDuplicateKeyUpdate({ set: { tag: sql`tag` } });
  }

  // ==================== FEEDS ====================
  // Feeds resolve to a list of FeedRow (post id + the timestamp it surfaced at),
  // which then goes through one batched hydration pass.

  async feedParati(
    limit: number,
    offset: number,
    type?: RookerPostType,
    excludeAuthors: string[] = [],
  ): Promise<FeedRow[]> {
    const rows = await this.db
      .select({
        postId: rookerPosts.id,
        createdAt: rookerPosts.createdAt,
        pinned: rookerPosts.pinned,
      })
      .from(rookerPosts)
      .where(
        and(
          isNull(rookerPosts.parentId),
          notDeleted(),
          notByAuthors(excludeAuthors),
          type ? eq(rookerPosts.type, type) : undefined,
        ),
      )
      .orderBy(desc(rookerPosts.pinned), desc(rookerPosts.createdAt))
      .limit(limit)
      .offset(offset);

    return rows.map((r) => ({
      postId: r.postId,
      surfacedAt: r.createdAt ?? new Date(0),
      retrinoByUuid: null,
    }));
  }

  async countParati(type?: RookerPostType): Promise<number> {
    const [r] = await this.db
      .select({ c: sql<number>`count(*)` })
      .from(rookerPosts)
      .where(
        and(
          isNull(rookerPosts.parentId),
          notHidden(rookerPosts.id),
          notDeleted(),
          type ? eq(rookerPosts.type, type) : undefined,
        ),
      );
    return Number(r?.c ?? 0);
  }

  /**
   * «N trinos nuevos»: top-level, visible, non-pinned trinos above `sinceId` on the tab, plus the
   * newest up to three distinct authors for the bar's heads. "siguiendo" counts what followees
   * authored (a retrino does not raise the count).
   */
  async countNewerThan(
    sinceId: number,
    tab: 'parati' | 'siguiendo',
    type: RookerPostType | undefined,
    followees: string[],
    excludeAuthors: string[] = [],
  ): Promise<{ count: number; authors: PostAuthor[] }> {
    if (tab === 'siguiendo' && followees.length === 0) {
      return { count: 0, authors: [] };
    }

    const where = and(
      gt(rookerPosts.id, sinceId),
      isNull(rookerPosts.parentId),
      eq(rookerPosts.pinned, false),
      notHidden(rookerPosts.id),
      notDeleted(),
      notByAuthors(excludeAuthors),
      tab === 'siguiendo' ? inArray(rookerPosts.uuid, followees) : undefined,
      type ? eq(rookerPosts.type, type) : undefined,
    );

    const [[total], authorRows] = await Promise.all([
      this.db
        .select({ c: sql<number>`count(*)` })
        .from(rookerPosts)
        .where(where),
      this.db
        .select({
          uuid: rotomUsers.uuid,
          username: rotomUsers.username,
          handle: rookerProfiles.handle,
          displayName: rookerProfiles.displayName,
          partnerPokemonId: rookerProfiles.partnerPokemonId,
          institution: rookerProfiles.institution,
          newest: sql<number>`max(${rookerPosts.id})`,
        })
        .from(rookerPosts)
        .innerJoin(rotomUsers, eq(rotomUsers.uuid, rookerPosts.uuid))
        .leftJoin(rookerProfiles, eq(rookerProfiles.uuid, rotomUsers.uuid))
        .where(where)
        .groupBy(
          rotomUsers.uuid,
          rotomUsers.username,
          rookerProfiles.handle,
          rookerProfiles.displayName,
          rookerProfiles.partnerPokemonId,
          rookerProfiles.institution,
        )
        .orderBy(desc(sql`max(${rookerPosts.id})`))
        .limit(3),
    ]);

    return {
      count: Number(total?.c ?? 0),
      authors: authorRows.map((a) => ({
        uuid: a.uuid,
        username: a.username,
        handle: a.handle ?? null,
        displayName: a.displayName ?? null,
        partnerPokemonId: a.partnerPokemonId ?? null,
        isVerified: a.institution !== null,
        institution: a.institution ?? null,
      })),
    };
  }

  async findFollowees(uuid: string): Promise<string[]> {
    const rows = await this.db
      .select({ uuid: rookerFollows.followeeUuid })
      .from(rookerFollows)
      .where(eq(rookerFollows.followerUuid, uuid));
    return rows.map((r) => r.uuid);
  }

  // "siguiendo" surfaces two things: posts authored by a followee, and posts a
  // followee retrinoed. Both are pulled with a window big enough to cover the
  // page, merged, deduped and sliced by the service.
  async feedSiguiendoCandidates(
    followees: string[],
    window: number,
    type?: RookerPostType,
    excludeAuthors: string[] = [],
  ): Promise<FeedRow[]> {
    if (followees.length === 0) return [];

    const [authored, retrinoed] = await Promise.all([
      this.db
        .select({ postId: rookerPosts.id, createdAt: rookerPosts.createdAt })
        .from(rookerPosts)
        .where(
          and(
            inArray(rookerPosts.uuid, followees),
            isNull(rookerPosts.parentId),
            notDeleted(),
            notByAuthors(excludeAuthors),
            type ? eq(rookerPosts.type, type) : undefined,
          ),
        )
        .orderBy(desc(rookerPosts.createdAt))
        .limit(window),

      this.db
        .select({
          postId: rookerRetrinos.postId,
          createdAt: rookerRetrinos.createdAt,
          retrinoByUuid: rookerRetrinos.uuid,
        })
        .from(rookerRetrinos)
        .innerJoin(rookerPosts, eq(rookerPosts.id, rookerRetrinos.postId))
        .where(
          and(
            inArray(rookerRetrinos.uuid, followees),
            notDeleted(),
            notByAuthors(excludeAuthors),
            type ? eq(rookerPosts.type, type) : undefined,
          ),
        )
        .orderBy(desc(rookerRetrinos.createdAt))
        .limit(window),
    ]);

    return [
      ...authored.map((r) => ({
        postId: r.postId,
        surfacedAt: r.createdAt ?? new Date(0),
        retrinoByUuid: null as string | null,
      })),
      ...retrinoed.map((r) => ({
        postId: r.postId,
        surfacedAt: r.createdAt ?? new Date(0),
        retrinoByUuid: r.retrinoByUuid,
      })),
    ];
  }

  async findReplyIds(
    parentId: number,
    limit = 100,
    excludeAuthors: string[] = [],
  ): Promise<FeedRow[]> {
    const rows = await this.db
      .select({ postId: rookerPosts.id, createdAt: rookerPosts.createdAt })
      .from(rookerPosts)
      .where(
        and(
          eq(rookerPosts.parentId, parentId),
          notDeleted(),
          notByAuthors(excludeAuthors),
        ),
      )
      .orderBy(rookerPosts.createdAt)
      .limit(limit);
    return rows.map((r) => ({
      postId: r.postId,
      surfacedAt: r.createdAt ?? new Date(0),
      retrinoByUuid: null,
    }));
  }

  async findPostIdsByAuthor(
    uuid: string,
    types: RookerPostType[] | null,
    mediaOnly: boolean,
    limit: number,
    offset: number,
  ): Promise<FeedRow[]> {
    const conditions = [
      eq(rookerPosts.uuid, uuid),
      isNull(rookerPosts.parentId),
      notDeleted(),
    ];
    if (types && types.length > 0) {
      conditions.push(inArray(rookerPosts.type, types));
    }
    if (mediaOnly) {
      conditions.push(sql`${rookerPosts.mediaUrl} IS NOT NULL`);
    }

    const rows = await this.db
      .select({ postId: rookerPosts.id, createdAt: rookerPosts.createdAt })
      .from(rookerPosts)
      .where(and(...conditions))
      // D20: the trino the author pinned to their profile leads (`posts.pinned` means
      // «fijado por el nido» and only orders the nido); then newest first.
      .orderBy(
        desc(
          sql`(${rookerPosts.id} <=> (SELECT ${rookerProfiles.pinnedPostId} FROM ${rookerProfiles} WHERE ${rookerProfiles.uuid} = ${uuid}))`,
        ),
        desc(rookerPosts.createdAt),
      )
      .limit(limit)
      .offset(offset);

    return rows.map((r) => ({
      postId: r.postId,
      surfacedAt: r.createdAt ?? new Date(0),
      retrinoByUuid: null,
    }));
  }

  async findBookmarkedPostIds(
    uuid: string,
    limit: number,
    offset: number,
  ): Promise<FeedRow[]> {
    const rows = await this.db
      .select({
        postId: rookerBookmarks.postId,
        createdAt: rookerBookmarks.createdAt,
      })
      .from(rookerBookmarks)
      .innerJoin(rookerPosts, eq(rookerPosts.id, rookerBookmarks.postId))
      .where(and(eq(rookerBookmarks.uuid, uuid), notDeleted()))
      .orderBy(desc(rookerBookmarks.createdAt))
      .limit(limit)
      .offset(offset);

    return rows.map((r) => ({
      postId: r.postId,
      surfacedAt: r.createdAt ?? new Date(0),
      retrinoByUuid: null,
    }));
  }

  // ==================== HYDRATION ====================
  // ONE batched pass: 9 queries total regardless of how many posts are in the page.

  /**
   * `withQuote` is false only for the recursive pass that resolves a quoted trino: a quote is one
   * level deep, so the quoted trino never carries a quote of its own.
   */
  async hydrate(
    rows: FeedRow[],
    viewer?: string,
    withQuote = true,
  ): Promise<PostView[]> {
    if (rows.length === 0) return [];

    const ids = [...new Set(rows.map((r) => r.postId))];

    // The one place a moderator hide has to bite. Rooker has no hide column of
    // its own, so the decision lives in `boffmedia_content_moderation` and this
    // filter is what applies it — and because EVERY feed (para ti, siguiendo,
    // replies, an author's page, bookmarks, search) funnels its ids through
    // this single hydration pass, filtering here covers all of them at once
    // instead of eight `where` clauses that can drift apart.
    const posts = await this.db
      .select()
      .from(rookerPosts)
      .where(
        and(
          inArray(rookerPosts.id, ids),
          notHidden(rookerPosts.id),
          notDeleted(),
        ),
      );

    if (posts.length === 0) return [];

    const authorUuids = [...new Set(posts.map((p) => p.uuid))];
    const captureIds = posts
      .map((p) => p.captureId)
      .filter((v): v is number => v !== null);
    const replayIds = posts
      .map((p) => p.replayId)
      .filter((v): v is number => v !== null);
    const retrinoerUuids = [
      ...new Set(
        rows.map((r) => r.retrinoByUuid).filter((v): v is string => v !== null),
      ),
    ];

    const [
      authors,
      replyCounts,
      retrinoCounts,
      reactionCounts,
      myReactions,
      myRetrinos,
      myBookmarks,
      captures,
      battles,
      retrinoers,
      pollRows,
      pollTallies,
      myPollVotes,
    ] = await Promise.all([
      this.db
        .select({
          uuid: rotomUsers.uuid,
          username: rotomUsers.username,
          handle: rookerProfiles.handle,
          displayName: rookerProfiles.displayName,
          partnerPokemonId: rookerProfiles.partnerPokemonId,
          institution: rookerProfiles.institution,
        })
        .from(rotomUsers)
        .leftJoin(rookerProfiles, eq(rookerProfiles.uuid, rotomUsers.uuid))
        .where(inArray(rotomUsers.uuid, authorUuids)),

      this.db
        .select({ parentId: rookerPosts.parentId, c: sql<number>`count(*)` })
        .from(rookerPosts)
        .where(and(inArray(rookerPosts.parentId, ids), notDeleted()))
        .groupBy(rookerPosts.parentId),

      this.db
        .select({ postId: rookerRetrinos.postId, c: sql<number>`count(*)` })
        .from(rookerRetrinos)
        .where(inArray(rookerRetrinos.postId, ids))
        .groupBy(rookerRetrinos.postId),

      this.db
        .select({
          postId: rookerReactions.postId,
          type: rookerReactions.type,
          c: sql<number>`count(*)`,
        })
        .from(rookerReactions)
        .where(inArray(rookerReactions.postId, ids))
        .groupBy(rookerReactions.postId, rookerReactions.type),

      viewer
        ? this.db
            .select({
              postId: rookerReactions.postId,
              type: rookerReactions.type,
            })
            .from(rookerReactions)
            .where(
              and(
                inArray(rookerReactions.postId, ids),
                eq(rookerReactions.uuid, viewer),
              ),
            )
        : Promise.resolve([] as { postId: number; type: string }[]),

      viewer
        ? this.db
            .select({ postId: rookerRetrinos.postId })
            .from(rookerRetrinos)
            .where(
              and(
                inArray(rookerRetrinos.postId, ids),
                eq(rookerRetrinos.uuid, viewer),
              ),
            )
        : Promise.resolve([] as { postId: number }[]),

      viewer
        ? this.db
            .select({ postId: rookerBookmarks.postId })
            .from(rookerBookmarks)
            .where(
              and(
                inArray(rookerBookmarks.postId, ids),
                eq(rookerBookmarks.uuid, viewer),
              ),
            )
        : Promise.resolve([] as { postId: number }[]),

      captureIds.length > 0
        ? this.db
            .select()
            .from(pokedexRegistry)
            .where(inArray(pokedexRegistry.id, captureIds))
        : Promise.resolve([]),

      replayIds.length > 0
        ? this.db
            .select({
              id: rotomReplays.id,
              side1: rotomReplays.side1,
              side2: rotomReplays.side2,
              winner: rotomReplays.winner,
              createdAt: rotomReplays.createdAt,
            })
            .from(rotomReplays)
            .where(inArray(rotomReplays.id, replayIds))
        : Promise.resolve([]),

      retrinoerUuids.length > 0
        ? this.db
            .select({
              uuid: rookerProfiles.uuid,
              handle: rookerProfiles.handle,
            })
            .from(rookerProfiles)
            .where(inArray(rookerProfiles.uuid, retrinoerUuids))
        : Promise.resolve([]),

      this.polls.findPollsByPostIds(ids),
      this.polls.tallies(ids),
      viewer
        ? this.polls.myVotes(ids, viewer)
        : Promise.resolve([] as { postId: number; optionIndex: number }[]),
    ]);

    // Citar: resolve the quoted trinos one level deep through the same pass, so a deleted,
    // hidden or never-visible target simply does not come back and reads as «missing».
    const quoteIds = [
      ...new Set(
        posts.map((p) => p.quoteId).filter((v): v is number => v !== null),
      ),
    ];
    const quoted =
      withQuote && quoteIds.length > 0
        ? await this.hydrate(
            quoteIds.map((postId) => ({
              postId,
              surfacedAt: new Date(),
              retrinoByUuid: null,
            })),
            viewer,
            false,
          )
        : [];
    const quoteMap = new Map(quoted.map((q) => [q.id, q]));
    // A quoted trino by someone the reader muted or blocked, or who blocked the reader, reads as
    // missing, the same as a deleted one: a quote must not carry a hidden author back into view.
    const hiddenQuoted = new Set(
      quoted.length > 0 && viewer
        ? await this.blocks.hiddenAuthorsFor(viewer)
        : [],
    );

    const pollMap = new Map(pollRows.map((r) => [r.postId, r]));
    const tallyMap = new Map(
      pollTallies.map((t) => [`${t.postId}:${t.optionIndex}`, t.c]),
    );
    const myVoteMap = new Map(
      myPollVotes.map((v) => [v.postId, v.optionIndex]),
    );

    const authorMap = new Map<string, PostAuthor>(
      authors.map((a) => [
        a.uuid,
        {
          uuid: a.uuid,
          username: a.username,
          handle: a.handle ?? null,
          displayName: a.displayName ?? null,
          partnerPokemonId: a.partnerPokemonId ?? null,
          isVerified: a.institution !== null,
          institution: a.institution ?? null,
        },
      ]),
    );

    const replyMap = new Map<number, number>(
      replyCounts
        .filter((r) => r.parentId !== null)
        .map((r) => [r.parentId as number, Number(r.c)]),
    );
    const retrinoMap = new Map<number, number>(
      retrinoCounts.map((r) => [r.postId, Number(r.c)]),
    );

    const reactionMap = new Map<number, ReactionCounts>();
    for (const r of reactionCounts) {
      const bucket = reactionMap.get(r.postId) ?? emptyReactionCounts();
      if (r.type in bucket) {
        bucket[r.type as RookerReactionType] = Number(r.c);
      }
      reactionMap.set(r.postId, bucket);
    }

    const myReactionMap = new Map<number, string>(
      myReactions.map((r) => [r.postId, r.type]),
    );
    const myRetrinoSet = new Set(myRetrinos.map((r) => r.postId));
    const myBookmarkSet = new Set(myBookmarks.map((r) => r.postId));

    const captureMap = new Map(captures.map((c) => [c.id, c]));
    const battleMap = new Map(battles.map((b) => [b.id, b]));
    const retrinoerMap = new Map(retrinoers.map((r) => [r.uuid, r.handle]));

    const postMap = new Map(posts.map((p) => [p.id, p]));

    // Emit in the order the feed produced, not the order the DB returned.
    const views: PostView[] = [];
    for (const row of rows) {
      const p = postMap.get(row.postId);
      if (!p) continue;

      const capture =
        p.captureId !== null ? captureMap.get(p.captureId) : undefined;
      const battle =
        p.replayId !== null ? battleMap.get(p.replayId) : undefined;

      views.push({
        id: p.id,
        author: authorMap.get(p.uuid) ?? {
          uuid: p.uuid,
          username: 'unknown',
          handle: null,
          displayName: null,
          partnerPokemonId: null,
          isVerified: false,
          institution: null,
        },
        text: p.text ?? null,
        type: p.type as RookerPostType,
        createdAt: p.createdAt ?? null,
        pinned: p.pinned ?? false,
        parentId: p.parentId ?? null,
        counts: {
          replies: replyMap.get(p.id) ?? 0,
          retrinos: retrinoMap.get(p.id) ?? 0,
          reactions: reactionMap.get(p.id) ?? emptyReactionCounts(),
        },
        me: {
          reaction:
            (myReactionMap.get(p.id) as RookerReactionType | undefined) ?? null,
          retrino: myRetrinoSet.has(p.id),
          bookmark: myBookmarkSet.has(p.id),
        },
        capture: capture
          ? {
              pokemonId: capture.pokemonId,
              formId: capture.formId,
              paletteId: capture.paletteId,
              shiny: capture.paletteId !== 'none',
              caughtAt: capture.caughtAt ?? null,
            }
          : null,
        battle: battle
          ? {
              replayId: battle.id,
              side1: battle.side1,
              side2: battle.side2,
              winner: battle.winner ?? null,
              createdAt: battle.createdAt ?? null,
            }
          : null,
        mediaUrl: p.mediaUrl ?? null,
        place: p.place ?? null,
        quote: this.quoteOf(p.quoteId, withQuote, quoteMap, hiddenQuoted),
        poll: this.pollOf(p, pollMap.get(p.id), tallyMap, myVoteMap, viewer),
        retrinoBy: row.retrinoByUuid
          ? (retrinoerMap.get(row.retrinoByUuid) ?? null)
          : null,
      });
    }

    return views;
  }

  private quoteOf(
    quoteId: number | null,
    withQuote: boolean,
    quoteMap: Map<number, PostView>,
    hidden: Set<string> = new Set(),
  ): PostQuote | null {
    if (quoteId === null || !withQuote) return null;
    const found = quoteMap.get(quoteId) ?? null;
    const post =
      found && hidden.size > 0 && hidden.has(found.author.uuid) ? null : found;
    return { missing: post === null, post };
  }

  /**
   * Results (counts and total) stay null until the viewer may see them: after voting, once the
   * poll closed, or to the author. Hiding them before a vote is what keeps an early result from
   * steering the vote (D18).
   */
  private pollOf(
    post: { id: number; uuid: string },
    poll: { options: string[]; expiresAt: Date } | undefined,
    tallyMap: Map<string, number>,
    myVoteMap: Map<number, number>,
    viewer?: string,
  ): PostPoll | null {
    if (!poll) return null;
    const closed = poll.expiresAt.getTime() <= Date.now();
    const myVote = myVoteMap.get(post.id) ?? null;
    const showResults =
      closed ||
      myVote !== null ||
      (viewer !== undefined && viewer === post.uuid);
    const counts = poll.options.map(
      (_, i) => tallyMap.get(`${post.id}:${i}`) ?? 0,
    );
    return {
      options: poll.options,
      counts: showResults ? counts : null,
      total: showResults ? counts.reduce((a, b) => a + b, 0) : null,
      myVote,
      expiresAt: poll.expiresAt,
      closed,
    };
  }

  // ==================== REACTIONS / RETRINOS / BOOKMARKS ====================

  async findReaction(postId: number, uuid: string) {
    const rows = await this.db
      .select()
      .from(rookerReactions)
      .where(
        and(eq(rookerReactions.postId, postId), eq(rookerReactions.uuid, uuid)),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async upsertReaction(
    postId: number,
    uuid: string,
    type: RookerReactionType,
  ): Promise<void> {
    await this.db
      .insert(rookerReactions)
      .values({ postId, uuid, type })
      .onDuplicateKeyUpdate({ set: { type } });
  }

  async deleteReaction(postId: number, uuid: string): Promise<void> {
    await this.db
      .delete(rookerReactions)
      .where(
        and(eq(rookerReactions.postId, postId), eq(rookerReactions.uuid, uuid)),
      );
  }

  async findRetrino(postId: number, uuid: string) {
    const rows = await this.db
      .select()
      .from(rookerRetrinos)
      .where(
        and(eq(rookerRetrinos.postId, postId), eq(rookerRetrinos.uuid, uuid)),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async insertRetrino(postId: number, uuid: string): Promise<void> {
    await this.db
      .insert(rookerRetrinos)
      .values({ postId, uuid })
      .onDuplicateKeyUpdate({ set: { postId } });
  }

  async deleteRetrino(postId: number, uuid: string): Promise<void> {
    await this.db
      .delete(rookerRetrinos)
      .where(
        and(eq(rookerRetrinos.postId, postId), eq(rookerRetrinos.uuid, uuid)),
      );
  }

  async findBookmark(postId: number, uuid: string) {
    const rows = await this.db
      .select()
      .from(rookerBookmarks)
      .where(
        and(eq(rookerBookmarks.postId, postId), eq(rookerBookmarks.uuid, uuid)),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async insertBookmark(postId: number, uuid: string): Promise<void> {
    await this.db
      .insert(rookerBookmarks)
      .values({ postId, uuid })
      .onDuplicateKeyUpdate({ set: { postId } });
  }

  async deleteBookmark(postId: number, uuid: string): Promise<void> {
    await this.db
      .delete(rookerBookmarks)
      .where(
        and(eq(rookerBookmarks.postId, postId), eq(rookerBookmarks.uuid, uuid)),
      );
  }

  // ==================== FOLLOWS ====================

  async findFollow(followerUuid: string, followeeUuid: string) {
    const rows = await this.db
      .select()
      .from(rookerFollows)
      .where(
        and(
          eq(rookerFollows.followerUuid, followerUuid),
          eq(rookerFollows.followeeUuid, followeeUuid),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async insertFollow(
    followerUuid: string,
    followeeUuid: string,
  ): Promise<void> {
    await this.db
      .insert(rookerFollows)
      .values({ followerUuid, followeeUuid })
      .onDuplicateKeyUpdate({ set: { followerUuid } });
  }

  async deleteFollow(
    followerUuid: string,
    followeeUuid: string,
  ): Promise<void> {
    await this.db
      .delete(rookerFollows)
      .where(
        and(
          eq(rookerFollows.followerUuid, followerUuid),
          eq(rookerFollows.followeeUuid, followeeUuid),
        ),
      );
  }

  async countFollowers(uuid: string): Promise<number> {
    const [r] = await this.db
      .select({ c: sql<number>`count(*)` })
      .from(rookerFollows)
      .where(eq(rookerFollows.followeeUuid, uuid));
    return Number(r?.c ?? 0);
  }

  /** Which of `uuids` the viewer follows. A guest follows nobody. */
  async viewerFollowsAmong(
    viewer: string | undefined,
    uuids: string[],
  ): Promise<Set<string>> {
    if (!viewer || uuids.length === 0) return new Set();
    const rows = await this.db
      .select({ uuid: rookerFollows.followeeUuid })
      .from(rookerFollows)
      .where(
        and(
          eq(rookerFollows.followerUuid, viewer),
          inArray(rookerFollows.followeeUuid, uuids),
        ),
      );
    return new Set(rows.map((r) => r.uuid));
  }

  /**
   * One page of who follows `uuid` (`followers`) or whom `uuid` follows (`following`), newest
   * follow first, with the VIEWER's follow state on every row. The page is `limit` long
   * (callers ask for one extra to learn `hasMore`). Players the viewer muted or blocked are left out.
   */
  async findFollowList(
    kind: 'followers' | 'following',
    uuid: string,
    viewer: string | undefined,
    excludeAuthors: string[],
    limit: number,
    offset: number,
  ): Promise<FollowListItem[]> {
    const listed =
      kind === 'followers'
        ? rookerFollows.followerUuid
        : rookerFollows.followeeUuid;
    const anchor =
      kind === 'followers'
        ? rookerFollows.followeeUuid
        : rookerFollows.followerUuid;

    const rows = await this.db
      .select({
        uuid: rookerProfiles.uuid,
        handle: rookerProfiles.handle,
        displayName: rookerProfiles.displayName,
        partnerPokemonId: rookerProfiles.partnerPokemonId,
        institution: rookerProfiles.institution,
        username: rotomUsers.username,
        followers: sql<number>`(SELECT count(*) FROM ${rookerFollows} AS rf WHERE rf.followee_uuid = ${rookerProfiles.uuid})`,
      })
      .from(rookerFollows)
      .innerJoin(rookerProfiles, eq(rookerProfiles.uuid, listed))
      .innerJoin(rotomUsers, eq(rotomUsers.uuid, rookerProfiles.uuid))
      .where(
        and(
          eq(anchor, uuid),
          excludeAuthors.length > 0
            ? notInArray(rookerProfiles.uuid, excludeAuthors)
            : undefined,
        ),
      )
      .orderBy(desc(rookerFollows.createdAt), rookerProfiles.handle)
      .limit(limit)
      .offset(offset);

    const following = await this.viewerFollowsAmong(
      viewer,
      rows.map((r) => r.uuid),
    );
    return rows.map((r) => ({
      uuid: r.uuid,
      username: r.username,
      handle: r.handle,
      displayName: r.displayName ?? null,
      partnerPokemonId: r.partnerPokemonId ?? null,
      followers: Number(r.followers),
      institution: r.institution ?? null,
      isVerified: r.institution !== null,
      isFollowing: following.has(r.uuid),
    }));
  }

  // ==================== PROFILES ====================

  async findProfileByHandle(handle: string) {
    const rows = await this.db
      .select({
        uuid: rookerProfiles.uuid,
        handle: rookerProfiles.handle,
        displayName: rookerProfiles.displayName,
        bio: rookerProfiles.bio,
        link: rookerProfiles.link,
        partnerPokemonId: rookerProfiles.partnerPokemonId,
        institution: rookerProfiles.institution,
        vitrina: rookerProfiles.vitrina,
        pinnedPostId: rookerProfiles.pinnedPostId,
        displayPrefs: rookerProfiles.displayPrefs,
        createdAt: rookerProfiles.createdAt,
        username: rotomUsers.username,
      })
      .from(rookerProfiles)
      .innerJoin(rotomUsers, eq(rotomUsers.uuid, rookerProfiles.uuid))
      .where(eq(rookerProfiles.handle, handle))
      .limit(1);
    return rows[0] ?? null;
  }

  async findProfileByUuid(uuid: string): Promise<RookerProfile | null> {
    const rows = await this.db
      .select()
      .from(rookerProfiles)
      .where(eq(rookerProfiles.uuid, uuid))
      .limit(1);
    return rows[0] ?? null;
  }

  async findHandleOwner(handle: string): Promise<string | null> {
    const rows = await this.db
      .select({ uuid: rookerProfiles.uuid })
      .from(rookerProfiles)
      .where(eq(rookerProfiles.handle, handle))
      .limit(1);
    return rows[0]?.uuid ?? null;
  }

  /**
   * A plain INSERT, deliberately not {@link upsertProfile}.
   *
   * The table has two unique keys — `uuid` (the PK) and `handle`. With
   * `ON DUPLICATE KEY UPDATE`, a handle that collides with a *different* player's row
   * makes MySQL update THAT row instead of inserting ours: the colliding player gets
   * their own handle rewritten and the new player still ends up with no profile. A bare
   * insert surfaces the collision as ER_DUP_ENTRY, which is what lets the caller move on
   * to the next candidate handle.
   */
  async insertProfile(
    uuid: string,
    handle: string,
    displayName: string | null,
  ): Promise<void> {
    await this.db.insert(rookerProfiles).values({ uuid, handle, displayName });
  }

  async upsertProfile(
    uuid: string,
    values: {
      handle: string;
      displayName?: string | null;
      bio?: string | null;
      link?: string | null;
      partnerPokemonId?: number | null;
      /** Registry row ids in display order; null clears the choice (the shelf shows the newest). */
      vitrina?: number[] | null;
    },
  ): Promise<void> {
    const set: Record<string, unknown> = {
      handle: values.handle,
      updatedAt: new Date(),
    };
    if (values.displayName !== undefined) set.displayName = values.displayName;
    if (values.bio !== undefined) set.bio = values.bio;
    if (values.link !== undefined) set.link = values.link;
    if (values.partnerPokemonId !== undefined) {
      set.partnerPokemonId = values.partnerPokemonId;
    }
    if (values.vitrina !== undefined) set.vitrina = values.vitrina;

    await this.db
      .insert(rookerProfiles)
      .values({
        uuid,
        handle: values.handle,
        displayName: values.displayName ?? null,
        bio: values.bio ?? null,
        link: values.link ?? null,
        partnerPokemonId: values.partnerPokemonId ?? null,
        vitrina: values.vitrina ?? null,
      })
      .onDuplicateKeyUpdate({ set });
  }

  /** Pins (or, with null, unpins) a trino on the player's profile. One column: one at a time. */
  async setProfilePin(uuid: string, postId: number | null): Promise<void> {
    await this.db
      .update(rookerProfiles)
      .set({ pinnedPostId: postId })
      .where(eq(rookerProfiles.uuid, uuid));
  }

  async setDisplayPrefs(
    uuid: string,
    prefs: RookerDisplayPrefs,
  ): Promise<void> {
    await this.db
      .update(rookerProfiles)
      .set({ displayPrefs: prefs })
      .where(eq(rookerProfiles.uuid, uuid));
  }

  // ==================== VITRINA ====================

  /** The subset of `ids` that are this player's own CAUGHT registry rows (sightings do not count). */
  async ownedCaughtRegistryIds(uuid: string, ids: number[]): Promise<number[]> {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({ id: pokedexRegistry.id })
      .from(pokedexRegistry)
      .where(
        and(
          eq(pokedexRegistry.uuid, uuid),
          inArray(pokedexRegistry.id, ids),
          sql`${pokedexRegistry.caughtAt} IS NOT NULL`,
        ),
      );
    return rows.map((r) => r.id);
  }

  /**
   * The profile shelf: the chosen registry rows in the chosen order, or the 8 newest captures
   * when nothing was chosen (or every chosen row is gone). Always the owner's caught rows, so a
   * stale id can never show somebody else's Pokémon.
   */
  async resolveVitrina(
    uuid: string,
    chosen: number[] | null,
  ): Promise<VitrinaEntry[]> {
    const columns = {
      registryId: pokedexRegistry.id,
      pokemonId: pokedexRegistry.pokemonId,
      form: pokedexRegistry.formId,
      palette: pokedexRegistry.paletteId,
    };
    const toEntry = (r: {
      registryId: number;
      pokemonId: number;
      form: string;
      palette: string;
    }): VitrinaEntry => ({
      ...r,
      shiny: Boolean(r.palette) && r.palette !== 'none',
    });
    const caught = and(
      eq(pokedexRegistry.uuid, uuid),
      sql`${pokedexRegistry.caughtAt} IS NOT NULL`,
    );

    if (chosen && chosen.length > 0) {
      const rows = await this.db
        .select(columns)
        .from(pokedexRegistry)
        .where(and(caught, inArray(pokedexRegistry.id, chosen)));
      const byId = new Map(rows.map((r) => [r.registryId, r]));
      const ordered = chosen
        .map((id) => byId.get(id))
        .filter((r): r is NonNullable<typeof r> => r !== undefined);
      if (ordered.length > 0) return ordered.map(toEntry);
    }

    const rows = await this.db
      .select(columns)
      .from(pokedexRegistry)
      .where(caught)
      .orderBy(desc(pokedexRegistry.caughtAt), desc(pokedexRegistry.id))
      .limit(VITRINA_MAX);
    return rows.map(toEntry);
  }

  async profileCounts(uuid: string): Promise<ProfileCounts> {
    const [posts, followers, following] = await Promise.all([
      this.db
        .select({ c: sql<number>`count(*)` })
        .from(rookerPosts)
        .where(
          and(
            eq(rookerPosts.uuid, uuid),
            isNull(rookerPosts.parentId),
            notDeleted(),
          ),
        ),
      this.db
        .select({ c: sql<number>`count(*)` })
        .from(rookerFollows)
        .where(eq(rookerFollows.followeeUuid, uuid)),
      this.db
        .select({ c: sql<number>`count(*)` })
        .from(rookerFollows)
        .where(eq(rookerFollows.followerUuid, uuid)),
    ]);

    return {
      posts: Number(posts[0]?.c ?? 0),
      followers: Number(followers[0]?.c ?? 0),
      following: Number(following[0]?.c ?? 0),
    };
  }

  // Real derived trainer stats — read straight off the pokédex and the battle log.
  // `totalSpecies` is injected by the service (it owns the pokémon data source).
  async trainerStats(
    uuid: string,
    totalSpecies: number,
  ): Promise<TrainerStats> {
    const [captures, shinies, battles, distinctSpecies] = await Promise.all([
      this.db
        .select({ c: sql<number>`count(*)` })
        .from(pokedexRegistry)
        .where(
          and(
            eq(pokedexRegistry.uuid, uuid),
            sql`${pokedexRegistry.caughtAt} IS NOT NULL`,
          ),
        ),
      this.db
        .select({ c: sql<number>`count(*)` })
        .from(pokedexRegistry)
        .where(
          and(
            eq(pokedexRegistry.uuid, uuid),
            sql`${pokedexRegistry.caughtAt} IS NOT NULL`,
            ne(pokedexRegistry.paletteId, 'none'),
          ),
        ),
      this.db
        .select({ c: sql<number>`count(*)` })
        .from(rotomReplays)
        .where(or(eq(rotomReplays.side1, uuid), eq(rotomReplays.side2, uuid))),
      this.db
        .select({
          c: sql<number>`count(distinct ${pokedexRegistry.pokemonId})`,
        })
        .from(pokedexRegistry)
        .where(
          and(
            eq(pokedexRegistry.uuid, uuid),
            sql`${pokedexRegistry.caughtAt} IS NOT NULL`,
          ),
        ),
    ]);

    const caughtSpecies = Number(distinctSpecies[0]?.c ?? 0);
    const dexPct =
      totalSpecies > 0
        ? Math.round((caughtSpecies / totalSpecies) * 1000) / 10
        : 0;

    return {
      captures: Number(captures[0]?.c ?? 0),
      shinies: Number(shinies[0]?.c ?? 0),
      battles: Number(battles[0]?.c ?? 0),
      dexPct,
    };
  }

  // Species actually caught by this trainer — used to validate partnerPokemonId.
  async hasCaughtSpecies(uuid: string, pokemonId: number): Promise<boolean> {
    const rows = await this.db
      .select({ id: pokedexRegistry.id })
      .from(pokedexRegistry)
      .where(
        and(
          eq(pokedexRegistry.uuid, uuid),
          eq(pokedexRegistry.pokemonId, pokemonId),
          sql`${pokedexRegistry.caughtAt} IS NOT NULL`,
        ),
      )
      .limit(1);
    return rows.length > 0;
  }

  // ==================== TRENDS / SUGGESTIONS / SEARCH ====================

  async trends(limit: number): Promise<TrendItem[]> {
    const since = new Date(
      Date.now() - TRENDS_WINDOW_DAYS * 24 * 60 * 60 * 1000,
    );

    const rows = await this.db
      .select({
        tag: rookerHashtags.tag,
        c: sql<number>`count(distinct ${rookerHashtags.postId})`,
      })
      .from(rookerHashtags)
      .innerJoin(rookerPosts, eq(rookerPosts.id, rookerHashtags.postId))
      .where(and(gte(rookerPosts.createdAt, since), notDeleted()))
      .groupBy(rookerHashtags.tag)
      .orderBy(desc(sql`count(distinct ${rookerHashtags.postId})`))
      .limit(limit);

    return rows.map((r) => ({ tag: r.tag, posts: Number(r.c) }));
  }

  async suggestions(
    viewer: string | undefined,
    limit: number,
    excludeAuthors: string[] = [],
  ): Promise<SuggestionItem[]> {
    const exclude: string[] = [...excludeAuthors];
    if (viewer) {
      exclude.push(viewer, ...(await this.findFollowees(viewer)));
    }

    // Institution accounts are official voices, not people to follow by recommendation.
    const conditions = [isNull(rookerProfiles.institution)];
    if (exclude.length > 0) {
      conditions.push(notInArray(rookerProfiles.uuid, exclude));
    }

    const rows = await this.db
      .select({
        uuid: rookerProfiles.uuid,
        handle: rookerProfiles.handle,
        displayName: rookerProfiles.displayName,
        partnerPokemonId: rookerProfiles.partnerPokemonId,
        username: rotomUsers.username,
        followers: sql<number>`count(${rookerFollows.followerUuid})`,
      })
      .from(rookerProfiles)
      .innerJoin(rotomUsers, eq(rotomUsers.uuid, rookerProfiles.uuid))
      .leftJoin(
        rookerFollows,
        eq(rookerFollows.followeeUuid, rookerProfiles.uuid),
      )
      .where(and(...conditions))
      .groupBy(
        rookerProfiles.uuid,
        rookerProfiles.handle,
        rookerProfiles.displayName,
        rookerProfiles.partnerPokemonId,
        rotomUsers.username,
      )
      .orderBy(desc(sql`count(${rookerFollows.followerUuid})`))
      .limit(limit);

    return rows.map((r) => ({
      uuid: r.uuid,
      username: r.username,
      handle: r.handle,
      displayName: r.displayName ?? null,
      partnerPokemonId: r.partnerPokemonId ?? null,
      followers: Number(r.followers),
    }));
  }

  /**
   * «Lo más sonado hoy»: the top-level trino that gathered the most reactions since `since`
   * (a reaction counts on the day it was left, not the day the trino was written). Hidden
   * and deleted trinos never qualify; ties go to the newest trino. One row, or null.
   */
  async topReactedSince(
    since: Date,
    excludeAuthors: string[] = [],
  ): Promise<FeedRow | null> {
    const reactions = sql<number>`count(${rookerReactions.uuid})`;
    const rows = await this.db
      .select({ postId: rookerPosts.id, createdAt: rookerPosts.createdAt })
      .from(rookerReactions)
      .innerJoin(rookerPosts, eq(rookerPosts.id, rookerReactions.postId))
      .where(
        and(
          gte(rookerReactions.createdAt, since),
          isNull(rookerPosts.parentId),
          notHidden(rookerPosts.id),
          notDeleted(),
          notByAuthors(excludeAuthors),
        ),
      )
      .groupBy(rookerPosts.id, rookerPosts.createdAt)
      .orderBy(
        desc(reactions),
        desc(rookerPosts.createdAt),
        desc(rookerPosts.id),
      )
      .limit(1);

    const top = rows[0];
    if (!top) return null;
    return {
      postId: top.postId,
      surfacedAt: top.createdAt ?? new Date(),
      retrinoByUuid: null,
    };
  }

  /** Profiles (with username and follower count) for a set of uuids; players with no Rooker profile are absent. */
  async profilesByUuids(uuids: string[]): Promise<SuggestionItem[]> {
    if (uuids.length === 0) return [];
    const rows = await this.db
      .select({
        uuid: rookerProfiles.uuid,
        handle: rookerProfiles.handle,
        displayName: rookerProfiles.displayName,
        partnerPokemonId: rookerProfiles.partnerPokemonId,
        username: rotomUsers.username,
        followers: sql<number>`count(${rookerFollows.followerUuid})`,
      })
      .from(rookerProfiles)
      .innerJoin(rotomUsers, eq(rotomUsers.uuid, rookerProfiles.uuid))
      .leftJoin(
        rookerFollows,
        eq(rookerFollows.followeeUuid, rookerProfiles.uuid),
      )
      .where(
        and(
          inArray(rookerProfiles.uuid, uuids),
          isNull(rookerProfiles.institution),
        ),
      )
      .groupBy(
        rookerProfiles.uuid,
        rookerProfiles.handle,
        rookerProfiles.displayName,
        rookerProfiles.partnerPokemonId,
        rotomUsers.username,
      );

    return rows.map((r) => ({
      uuid: r.uuid,
      username: r.username,
      handle: r.handle,
      displayName: r.displayName ?? null,
      partnerPokemonId: r.partnerPokemonId ?? null,
      followers: Number(r.followers),
    }));
  }

  async searchUsers(
    term: string,
    limit: number,
    excludeAuthors: string[] = [],
    viewer?: string,
  ): Promise<SearchUserItem[]> {
    const rows = await this.db
      .select({
        uuid: rookerProfiles.uuid,
        handle: rookerProfiles.handle,
        displayName: rookerProfiles.displayName,
        partnerPokemonId: rookerProfiles.partnerPokemonId,
        institution: rookerProfiles.institution,
        username: rotomUsers.username,
        followers: sql<number>`count(${rookerFollows.followerUuid})`,
      })
      .from(rookerProfiles)
      .innerJoin(rotomUsers, eq(rotomUsers.uuid, rookerProfiles.uuid))
      .leftJoin(
        rookerFollows,
        eq(rookerFollows.followeeUuid, rookerProfiles.uuid),
      )
      .where(
        and(
          or(
            like(rookerProfiles.handle, `%${term}%`),
            like(rookerProfiles.displayName, `%${term}%`),
            like(rotomUsers.username, `%${term}%`),
          ),
          excludeAuthors.length > 0
            ? notInArray(rookerProfiles.uuid, excludeAuthors)
            : undefined,
        ),
      )
      .groupBy(
        rookerProfiles.uuid,
        rookerProfiles.handle,
        rookerProfiles.displayName,
        rookerProfiles.partnerPokemonId,
        rookerProfiles.institution,
        rotomUsers.username,
      )
      // A capped search with no order returned an arbitrary subset, so the same
      // term could yield different people on two calls. Most-followed first.
      .orderBy(
        desc(sql`count(${rookerFollows.followerUuid})`),
        rookerProfiles.handle,
      )
      .limit(limit);

    // The viewer's own follow state, so a result never offers Seguir on someone already followed.
    const following = await this.viewerFollowsAmong(
      viewer,
      rows.map((r) => r.uuid),
    );
    return rows.map((r) => ({
      uuid: r.uuid,
      username: r.username,
      handle: r.handle,
      displayName: r.displayName ?? null,
      partnerPokemonId: r.partnerPokemonId ?? null,
      followers: Number(r.followers),
      institution: r.institution ?? null,
      isVerified: r.institution !== null,
      isFollowing: following.has(r.uuid),
    }));
  }

  async searchPostIds(
    term: string,
    limit: number,
    excludeAuthors: string[] = [],
  ): Promise<FeedRow[]> {
    const rows = await this.db
      .select({ postId: rookerPosts.id, createdAt: rookerPosts.createdAt })
      .from(rookerPosts)
      .where(
        and(
          like(rookerPosts.text, `%${term}%`),
          notDeleted(),
          notByAuthors(excludeAuthors),
        ),
      )
      .orderBy(desc(rookerPosts.createdAt))
      .limit(limit);

    return rows.map((r) => ({
      postId: r.postId,
      surfacedAt: r.createdAt ?? new Date(0),
      retrinoByUuid: null,
    }));
  }

  async searchTags(term: string, limit: number): Promise<TrendItem[]> {
    const rows = await this.db
      .select({
        tag: rookerHashtags.tag,
        c: sql<number>`count(distinct ${rookerHashtags.postId})`,
      })
      .from(rookerHashtags)
      .innerJoin(rookerPosts, eq(rookerPosts.id, rookerHashtags.postId))
      .where(and(like(rookerHashtags.tag, `%${term}%`), notDeleted()))
      .groupBy(rookerHashtags.tag)
      .orderBy(desc(sql`count(distinct ${rookerHashtags.postId})`))
      .limit(limit);

    return rows.map((r) => ({ tag: r.tag, posts: Number(r.c) }));
  }
}
