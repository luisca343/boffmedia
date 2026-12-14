"use client"

import { useCallback, useMemo } from "react"
import { useTranslations } from "next-intl"
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query"
import { RookerService, type CreatePostBody, type UpdateProfileBody } from "@/services/api/smartrotom/rookerService"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import type { Registry } from "@/types/pokedex"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { toast } from "@/components/smartrotom/behavior/toast"
import type { ReportReason } from "@/services/api/boffmedia/moderationService"
import { useViewerRoles } from "@/services/useBoffSession"
import type {
  FeedChip,
  FeedTab,
  FollowListKind,
  ProfileTab,
  RookerFeed,
  RookerInstitution,
  RookerNewTrinos,
  NotificationTab,
  RookerNotificationList,
  RookerPost,
  RookerPostDetail,
} from "../_types"
import { publishAsFor } from "../_utils/institutions"
import { markPagesRead } from "../_utils/notifGroup"
import { applyReaction, type ReactionType } from "../_utils/reactions"

/** Rows per page, everywhere the nido pages by offset. */
export const PAGE_SIZE = 20

/** The SmartRotom uuid every Rooker endpoint is keyed by. `null` until signed in. */
export function useRookerUuid(): string | null {
  return useRotomUuid()
}

// Every read below goes out with the session token and the server takes the viewer
// (or the owner) from it. The uuid in these keys only partitions the cache, so a
// sign-in or sign-out never shows the other reader's flags or private lists.
export const rookerKeys = {
  all: ["rooker"] as const,
  me: (uuid?: string | null) => ["rooker", "me", uuid] as const,
  ownBan: (uuid?: string | null) => ["rooker", "ownban", uuid] as const,
  feed: (tab: FeedTab, chip: FeedChip, uuid?: string | null) => ["rooker", "feed", tab, chip, uuid] as const,
  // Not in POST_NAMESPACES: it holds a count, never posts, so the post patchers skip it.
  newTrinos: (tab: FeedTab, chip: FeedChip, uuid: string | null | undefined, since: number) =>
    ["rooker", "newtrinos", tab, chip, uuid, since] as const,
  post: (id: number, uuid?: string | null) => ["rooker", "post", id, uuid] as const,
  // A single post, not a post list: kept out of POST_NAMESPACES, refreshed by every `all` invalidation.
  notice: (uuid?: string | null) => ["rooker", "notice", uuid] as const,
  profile: (handle: string, viewer?: string | null) => ["rooker", "profile", handle, viewer] as const,
  profilePosts: (handle: string, tab: ProfileTab, uuid?: string | null) =>
    ["rooker", "profile", handle, "posts", tab, uuid] as const,
  // Not under "profile": those entries are walked for posts, and a follow list holds none.
  followList: (handle: string, kind: FollowListKind, uuid?: string | null) =>
    ["rooker", "followlist", handle, kind, uuid] as const,
  trends: () => ["rooker", "trends"] as const,
  suggestions: (uuid?: string | null) => ["rooker", "suggestions", uuid] as const,
  // The top trino rides in here, but it is read-only on the idle pane, so it stays out of POST_NAMESPACES.
  today: (uuid?: string | null) => ["rooker", "today", uuid] as const,
  search: (q: string, uuid?: string | null) => ["rooker", "search", q, uuid] as const,
  notifications: (uuid: string, kind: NotificationTab = "todas") => ["rooker", "notifications", uuid, kind] as const,
  bookmarks: (uuid: string) => ["rooker", "bookmarks", uuid] as const,
}

// ── Reads ────────────────────────────────────────────────────────────────────

/**
 * The reader's own profile — their handle, their avatar, their counts. The nav chip and
 * every "go to my profile" link depend on it, so it is fetched once and cached long:
 * it changes only when the reader edits it, and that invalidates the namespace anyway.
 */
export function useMe() {
  const uuid = useRookerUuid()
  return useQuery({
    queryKey: rookerKeys.me(uuid),
    queryFn: () => RookerService.getMe(),
    enabled: Boolean(uuid),
    staleTime: 5 * 60_000,
  })
}

/**
 * «Sancionado»: the reader's own live content ban, so the composer can say why Publicar is
 * off before they try. Signed in only (a guest has no sanction and the route needs a session).
 */
export function useOwnBan() {
  const uuid = useRookerUuid()
  return useQuery({
    queryKey: rookerKeys.ownBan(uuid),
    queryFn: () => RookerService.getOwnBan(),
    enabled: Boolean(uuid),
    staleTime: 60_000,
  })
}

/**
 * The nido, paged by offset (`hasMore` says whether another page exists; the offset is
 * simply how many rows are already loaded). Screens flatten it with `mergeById`, which
 * also drops the repeat a shifting window can serve.
 */
export function useFeed(tab: FeedTab, chip: FeedChip) {
  const uuid = useRookerUuid()
  return useInfiniteQuery({
    queryKey: rookerKeys.feed(tab, chip, uuid),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      RookerService.getFeed({ tab, type: chip === "todo" ? undefined : chip, limit: PAGE_SIZE, offset: pageParam }),
    getNextPageParam: nextOffset,
    // Coming back to the tab must not slide new trinos in under the reader's eyes: the
    // «N trinos nuevos» bar (useNewTrinos) asks instead, and the reader chooses when.
    refetchOnWindowFocus: false,
    // "Siguiendo" is empty and meaningless for a signed-out reader — there is no
    // graph to follow — so it is only fetched once we know who is asking.
    enabled: tab === "parati" || Boolean(uuid),
  })
}

function nextOffset<P extends { hasMore?: boolean; items?: readonly unknown[] }>(
  last: P | undefined,
  pages: Array<P | undefined>,
) {
  if (!last?.hasMore) return undefined
  return pages.reduce((n, p) => n + (p?.items?.length ?? 0), 0)
}

/**
 * «N trinos nuevos». `since` is the highest non-pinned trino id on screen; the server counts
 * what is newer. It is asked when the window regains focus and when the reader refreshes,
 * never on a timer, and the first answer is simply "none": the list was fetched a moment
 * ago, so there is nothing to ask until the tab has been left and come back.
 *
 * `load` is the bar's press: it drops the older pages, refetches page 1 so the new trinos
 * land at the top, and the count resets on its own because `since` moves.
 */
export function useNewTrinos(tab: FeedTab, chip: FeedChip) {
  const uuid = useRookerUuid()
  const qc = useQueryClient()
  const feed = useFeed(tab, chip)
  const loaded = Boolean(feed.data)
  const since = useMemo(() => {
    let max = 0
    for (const page of feed.data?.pages ?? []) {
      for (const p of page?.items ?? []) if (!p.pinned && p.parentId == null && p.id > max) max = p.id
    }
    return max
  }, [feed.data])

  const none: RookerNewTrinos = { count: 0, authors: [] }
  const query = useQuery({
    queryKey: rookerKeys.newTrinos(tab, chip, uuid, since),
    queryFn: () => RookerService.getNewSince({ since, tab, type: chip === "todo" ? undefined : chip }),
    initialData: none,
    staleTime: Infinity,
    refetchOnWindowFocus: "always",
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchInterval: false,
    enabled: loaded && (tab === "parati" || Boolean(uuid)),
  })

  const load = async () => {
    qc.setQueryData<InfiniteData<RookerFeed>>(rookerKeys.feed(tab, chip, uuid), (data) =>
      data ? { pages: data.pages.slice(0, 1), pageParams: data.pageParams.slice(0, 1) } : data,
    )
    await feed.refetch()
  }

  return { count: query.data?.count ?? 0, authors: query.data?.authors ?? [], check: query.refetch, load }
}

export function usePost(id: number) {
  const uuid = useRookerUuid()
  return useQuery({
    queryKey: rookerKeys.post(id, uuid),
    queryFn: () => RookerService.getPost(id),
    enabled: Number.isFinite(id) && id > 0,
  })
}

/**
 * The institutions the signed-in reader may publish and pin as. The roles come from the
 * website session and are DISPLAY ONLY: the server decides on every publish and pin. Always
 * empty in the game window (the in-game session carries no roles), so nothing shows there.
 */
export function useHeldInstitutions(): RookerInstitution[] {
  const roles = useViewerRoles()
  return useMemo(() => publishAsFor(roles), [roles])
}

/**
 * «Aviso oficial» (RF-43): the first trino of the nido, but only when it is a pinned
 * institution trino. No route of its own: it is the feed's first row, and when that row is
 * not an official pin there is no notice (the block is absent, not empty).
 */
export function useOfficialNotice() {
  const uuid = useRookerUuid()
  return useQuery({
    queryKey: rookerKeys.notice(uuid),
    queryFn: () => RookerService.getFeed({ tab: "parati", limit: 1 }),
    select: (feed: RookerFeed): RookerPost | null => {
      const first = feed.items[0]
      return first && first.pinned && first.author.institution != null ? first : null
    },
  })
}

export function useProfile(handle: string) {
  const uuid = useRookerUuid()
  return useQuery({
    queryKey: rookerKeys.profile(handle, uuid),
    queryFn: () => RookerService.getProfile(handle),
    enabled: Boolean(handle),
  })
}

export function useProfilePosts(handle: string, tab: ProfileTab) {
  const uuid = useRookerUuid()
  return useInfiniteQuery({
    queryKey: rookerKeys.profilePosts(handle, tab, uuid),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => RookerService.getProfilePosts(handle, { tab, limit: PAGE_SIZE, offset: pageParam }),
    getNextPageParam: nextOffset,
    enabled: Boolean(handle),
  })
}

/**
 * Seguidores / Siguiendo of a profile, paged by offset. Each row's Seguir state is the READER's
 * (the server reads it off the session), so the key carries the reader's uuid.
 */
export function useFollowList(handle: string, kind: FollowListKind) {
  const uuid = useRookerUuid()
  return useInfiniteQuery({
    queryKey: rookerKeys.followList(handle, kind, uuid),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => RookerService.getFollowList(handle, kind, { limit: PAGE_SIZE, offset: pageParam }),
    getNextPageParam: nextOffset,
    enabled: Boolean(handle),
  })
}

/** One of the reader's own caught Pokédex rows, as the Vitrina and partner pickers offer it. */
export interface OwnCaught {
  registryId: number
  pokemonId: number
  form: string
  palette: string
  shiny: boolean
}

/** The registry endpoint's maximum page (its default is 20). Sightings are in there too, so read wide. */
const OWN_CAUGHT_LIMIT = 500

/**
 * The reader's own caught registry rows, newest first — what the Vitrina picker and the partner
 * picker draw from. Read straight from the registry the Pokédex app shows; Rooker stores nothing
 * about captures. The limit is explicit because the endpoint defaults to 20.
 */
export function useOwnCaught() {
  const t = useTranslations("rooker")
  const uuid = useRookerUuid()
  return useQuery({
    queryKey: ["rooker", "owncaught", uuid] as const,
    queryFn: async (): Promise<OwnCaught[]> => {
      const res = await PokemonService.getPokedexRegistries(uuid!, { limit: OWN_CAUGHT_LIMIT })
      if (!res.success || !res.data) throw new Error(res.userMessage ?? t("picker.loadError"))
      return (res.data as Array<Registry & { id?: number }>)
        .filter((r) => r.id != null && Boolean(r.caughtAt))
        .sort((a, b) => b.caughtAt.localeCompare(a.caughtAt))
        .map((r) => ({
          registryId: r.id as number,
          pokemonId: r.pokemonId,
          form: r.formId || "base",
          palette: r.paletteId || "none",
          shiny: Boolean(r.paletteId) && r.paletteId !== "none",
        }))
    },
    enabled: Boolean(uuid),
    staleTime: 60_000,
  })
}

export function useTrends(limit = 6) {
  return useQuery({
    queryKey: rookerKeys.trends(),
    // `?? []`: React Query rejects undefined, and an empty or older API reply has no `items`.
    queryFn: async () => (await RookerService.getTrends(limit))?.items ?? [],
  })
}

export function useSuggestions(limit = 3) {
  const uuid = useRookerUuid()
  return useQuery({
    queryKey: rookerKeys.suggestions(uuid),
    queryFn: async () => (await RookerService.getSuggestions(limit))?.items ?? [],
  })
}

/**
 * «Lo más sonado hoy» and «Jugando ahora». The idle pane mounts only while nothing is open,
 * so refetching on mount is "refetch when the pane opens": there is no interval and no focus
 * refetch. A refetch replaces the data in place, so what the reader already sees stays put.
 */
export function useToday() {
  const uuid = useRookerUuid()
  return useQuery({
    queryKey: rookerKeys.today(uuid),
    queryFn: () => RookerService.getToday(),
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  })
}

export function useSearch(q: string) {
  const uuid = useRookerUuid()
  const term = q.trim()
  return useQuery({
    queryKey: rookerKeys.search(term, uuid),
    queryFn: () => RookerService.search(term),
    enabled: term.length >= 2,
  })
}

/**
 * The inbox for one tab, paged. The server groups, filters by kind and counts, so the
 * client never derives either. Opening the screen always refetches (there is no live
 * push: the list is only as fresh as the last open), which also refreshes the rail's badge.
 */
export function useNotifications(kind: NotificationTab = "todas") {
  const uuid = useRookerUuid()
  return useInfiniteQuery({
    queryKey: rookerKeys.notifications(uuid ?? "", kind),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => RookerService.getNotifications({ kind, limit: PAGE_SIZE, offset: pageParam }),
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + (p?.items?.length ?? 0), 0)
      return last && loaded < last.total && last.items.length > 0 ? loaded : undefined
    },
    enabled: Boolean(uuid),
    refetchOnMount: "always",
  })
}

/**
 * The rail's unread badge: the server's own count of unread Rooker rows (D22), read from
 * the first page of the «Todas» tab so the badge and the list can never disagree.
 */
export function useUnreadBadge(): { count: number } {
  const { data } = useNotifications("todas")
  return { count: data?.pages[0]?.unread ?? 0 }
}

export function useBookmarks() {
  const uuid = useRookerUuid()
  return useInfiniteQuery({
    queryKey: rookerKeys.bookmarks(uuid ?? ""),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => RookerService.getBookmarks({ limit: PAGE_SIZE, offset: pageParam }),
    getNextPageParam: nextOffset,
    enabled: Boolean(uuid),
  })
}

// ── Writes ───────────────────────────────────────────────────────────────────

/** The namespaces whose cached data holds posts. Notifications also carry numeric ids, so they must not be walked. */
const POST_NAMESPACES = new Set(["feed", "post", "profile", "bookmarks", "search"])
const holdsPosts = (key: readonly unknown[]) => key[0] === "rooker" && POST_NAMESPACES.has(key[1] as string)

type PostPatch = (post: RookerPost) => RookerPost

function patchList(list: unknown, id: number, patch: PostPatch): unknown {
  if (!Array.isArray(list)) return list
  if (!list.some((p) => p?.id === id && p.counts)) return list
  return list.map((p) => (p?.id === id && p.counts ? patch(p as RookerPost) : p))
}

/** One cached value of any shape that can hold posts: a flat list, a thread, search results or infinite pages. */
function patchValue(value: unknown, id: number, patch: PostPatch): unknown {
  if (!value || typeof value !== "object") return value
  if (Array.isArray(value)) return patchList(value, id, patch)
  const v = value as Record<string, unknown>

  if (Array.isArray(v.pages)) {
    let changed = false
    const pages = v.pages.map((page: { items?: unknown }) => {
      const items = patchList(page?.items, id, patch)
      if (items === page?.items) return page
      changed = true
      return { ...page, items }
    })
    return changed ? { ...v, pages } : value
  }

  if (Array.isArray(v.replies)) {
    const detail = value as RookerPostDetail
    const post = detail.post && detail.post.id === id ? patch(detail.post) : detail.post
    const replies = detail.replies.some((r) => r.id === id)
      ? detail.replies.map((r) => (r.id === id ? patch(r) : r))
      : detail.replies
    return post === detail.post && replies === detail.replies ? value : { ...detail, post, replies }
  }

  if (Array.isArray(v.posts)) {
    const posts = patchList(v.posts, id, patch)
    return posts === v.posts ? value : { ...v, posts }
  }
  return value
}

/**
 * Rewrites one post wherever it currently sits in the cache — both nido tabs and every
 * chip, every profile tab, bookmarks, search results, the thread and its reply list. A
 * reaction fired from the timeline has to move the same counter the thread is showing,
 * and they are separate cache entries; without this the two disagree until a refetch.
 */
function patchPostEverywhere(qc: QueryClient, id: number, patch: PostPatch) {
  qc.setQueriesData({ predicate: (q) => holdsPosts(q.queryKey) }, (value: unknown) => patchValue(value, id, patch))
}

/**
 * Reacting is optimistic: the glyph fills and the counter moves on the tap, because a
 * round-trip's worth of dead time is exactly what makes a timeline feel broken. The
 * server is the authority on the final counts, so its response overwrites ours; on
 * failure we roll back to the snapshot.
 */
export function useReact() {
  const uuid = useRookerUuid()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, type }: { id: number; type: ReactionType }) => RookerService.react(id, uuid!, type),
    onMutate: async ({ id, type }) => {
      await qc.cancelQueries({ queryKey: rookerKeys.all })
      const snapshot = qc.getQueriesData({ queryKey: rookerKeys.all })
      patchPostEverywhere(qc, id, (post) => {
        const { counts, mine } = applyReaction(post.counts.reactions, post.me?.reaction ?? null, type)
        return {
          ...post,
          counts: { ...post.counts, reactions: counts },
          me: { reaction: mine, retrino: post.me?.retrino ?? false, bookmark: post.me?.bookmark ?? false },
        }
      })
      return { snapshot }
    },
    onError: (_err, _vars, ctx) => {
      ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data))
    },
    onSuccess: (server) => patchPostEverywhere(qc, server.id, () => server),
  })
}

export function useRetrino() {
  const uuid = useRookerUuid()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => RookerService.retrino(id, uuid!),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: rookerKeys.all })
      const snapshot = qc.getQueriesData({ queryKey: rookerKeys.all })
      patchPostEverywhere(qc, id, (post) => {
        const on = !(post.me?.retrino ?? false)
        return {
          ...post,
          counts: { ...post.counts, retrinos: Math.max(0, post.counts.retrinos + (on ? 1 : -1)) },
          me: { reaction: post.me?.reaction ?? null, retrino: on, bookmark: post.me?.bookmark ?? false },
        }
      })
      return { snapshot }
    },
    onError: (_err, _vars, ctx) => {
      ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data))
    },
    onSuccess: (server) => patchPostEverywhere(qc, server.id, () => server),
  })
}

/**
 * Votes are final, so there is no optimistic step: the buttons stay held while the request is
 * in flight and the server's trino (results now visible) replaces every cached copy. A refused
 * vote (already voted, or the poll closed meanwhile) refetches so the card shows the truth.
 */
export function useVote() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, option }: { id: number; option: number }) => RookerService.vote(id, option),
    onSuccess: (server) => patchPostEverywhere(qc, server.id, () => server),
    onError: () => {
      void qc.invalidateQueries({ queryKey: rookerKeys.all })
    },
  })
}

export function useBookmark() {
  const uuid = useRookerUuid()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => RookerService.bookmark(id, uuid!),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: rookerKeys.all })
      const snapshot = qc.getQueriesData({ queryKey: rookerKeys.all })
      patchPostEverywhere(qc, id, (post) => ({
        ...post,
        me: {
          reaction: post.me?.reaction ?? null,
          retrino: post.me?.retrino ?? false,
          bookmark: !(post.me?.bookmark ?? false),
        },
      }))
      return { snapshot }
    },
    onError: (_err, _vars, ctx) => {
      ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data))
    },
    onSuccess: (server) => patchPostEverywhere(qc, server.id, () => server),
    onSettled: () => {
      if (uuid) void qc.invalidateQueries({ queryKey: rookerKeys.bookmarks(uuid) })
    },
  })
}

/**
 * Foto: sends one image to the Rooker upload route and answers `{ url }`. Nothing is cached or
 * invalidated: the file only matters once a trino names it as `mediaUrl`.
 */
export function useUploadPhoto() {
  return useMutation({
    mutationFn: (image: File) => RookerService.uploadPhoto(image),
  })
}

/**
 * A new trino goes to the top of the nido's first page when it belongs there (the "Todo
 * el nido" tab, in the chip that matches its kind), so the author sees it land without a
 * refetch. Everything else it touches — a reply moves its parent's counter, a top-level
 * post moves the author's profile and the trends — is refetched rather than spliced by
 * hand, which is how counts drift.
 */
export function useCreatePost() {
  const uuid = useRookerUuid()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Omit<CreatePostBody, "uuid">) => RookerService.createPost({ ...body, uuid: uuid! }),
    onSuccess: (post) => {
      const topLevel = post.parentId == null
      if (topLevel) {
        qc.getQueryCache()
          .findAll({ queryKey: ["rooker", "feed", "parati"] })
          .forEach((q) => {
            const chip = q.queryKey[3] as FeedChip
            if (chip !== "todo" && chip !== post.type) return
            qc.setQueryData<InfiniteData<RookerFeed>>(q.queryKey, (data) => {
              if (!data?.pages.length) return data
              const [first, ...rest] = data.pages
              if (first.items.some((p) => p.id === post.id)) return data
              return { ...data, pages: [{ ...first, items: [post, ...first.items] }, ...rest] }
            })
          })
      }
      void qc.invalidateQueries({
        predicate: (q) => !(topLevel && q.queryKey[1] === "feed" && q.queryKey[2] === "parati"),
        queryKey: rookerKeys.all,
      })
    },
  })
}

/**
 * Fijar en el nido / Quitar de lo alto. The server flips the pin and answers with the trino;
 * the cached copies take that answer, then every list refetches because a pin changes the ORDER
 * of the nido (pinned first), which patching one row cannot express.
 */
export function usePinPost() {
  const uuid = useRookerUuid()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => RookerService.togglePin(id, uuid!),
    onSuccess: (server) => patchPostEverywhere(qc, server.id, () => server),
    onSettled: () => qc.invalidateQueries({ queryKey: rookerKeys.all }),
  })
}

/**
 * Fijar en tu perfil / Quitar. The pin changes the ORDER of the profile's Trinos tab and the
 * profile's own `pinnedPostId`, which patching one row cannot express: everything refetches.
 */
export function useProfilePin() {
  const uuid = useRookerUuid()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => RookerService.toggleProfilePin(id, uuid!),
    onSettled: () => qc.invalidateQueries({ queryKey: rookerKeys.all }),
  })
}

/**
 * Marks Rooker notifications read: the ids of the row just opened, or every Rooker row
 * when called with nothing. The rows turn read at once on every tab; the server's count
 * comes back with the refetch that follows.
 */
export function useMarkNotificationsRead() {
  const uuid = useRookerUuid()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (ids?: number[]) => RookerService.markNotificationsRead(ids),
    onMutate: (ids) => {
      const opened = ids ? new Set(ids) : null
      qc.setQueriesData<InfiniteData<RookerNotificationList>>(
        { queryKey: ["rooker", "notifications", uuid ?? ""] },
        (data) => data && markPagesRead(data, opened),
      )
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["rooker", "notifications", uuid ?? ""] }),
  })
}

/** Drops one post from every cached list that holds it (the sibling of `patchValue`). */
function removeValue(value: unknown, id: number): unknown {
  if (!value || typeof value !== "object") return value
  const without = (list: unknown) =>
    Array.isArray(list) && list.some((p) => p?.id === id) ? list.filter((p) => p?.id !== id) : list
  if (Array.isArray(value)) return without(value)
  const v = value as Record<string, unknown>

  if (Array.isArray(v.pages)) {
    let changed = false
    const pages = v.pages.map((page: { items?: unknown }) => {
      const items = without(page?.items)
      if (items === page?.items) return page
      changed = true
      return { ...page, items }
    })
    return changed ? { ...v, pages } : value
  }
  if (Array.isArray(v.replies)) {
    const replies = without(v.replies)
    return replies === v.replies ? value : { ...v, replies }
  }
  if (Array.isArray(v.posts)) {
    const posts = without(v.posts)
    return posts === v.posts ? value : { ...v, posts }
  }
  return value
}

/**
 * Deleting is optimistic: the trino leaves every list the moment it is confirmed, because
 * the reader is about to see a Deshacer toast and the row has to be gone behind it. The
 * server soft-deletes (replies stay attached), so after it settles everything that derived
 * from the trino — the parent's reply counter, the profile's trino count, the trends — is
 * refetched rather than corrected by hand.
 */
export function useDeletePost() {
  const uuid = useRookerUuid()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => RookerService.deletePost(id, uuid!),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: rookerKeys.all })
      const snapshot = qc.getQueriesData({ queryKey: rookerKeys.all })
      qc.setQueriesData({ predicate: (q) => holdsPosts(q.queryKey) }, (value: unknown) => removeValue(value, id))
      return { snapshot }
    },
    onError: (_err, _id, ctx) => {
      ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data))
    },
    onSettled: () => qc.invalidateQueries({ queryKey: rookerKeys.all }),
  })
}

/** Deshacer: the author brings the trino back; the lists refetch so it returns in its own place. */
export function useRestorePost() {
  const uuid = useRookerUuid()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => RookerService.restorePost(id, uuid!),
    onSettled: () => qc.invalidateQueries({ queryKey: rookerKeys.all }),
  })
}

/** Follow moves the target's follower count, the reader's following count, the
 *  suggestions list and the "Siguiendo" feed — so it invalidates rather than splices. */
export function useFollow() {
  const uuid = useRookerUuid()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (targetUuid: string) => RookerService.follow(uuid!, targetUuid),
    onSuccess: () => qc.invalidateQueries({ queryKey: rookerKeys.all }),
  })
}

export type RelationTarget = { uuid: string; name: string }

/**
 * Mute and block share one shape: apply, then a toast with Deshacer that applies the inverse.
 * Everything that derives from who the reader can see (every feed, the thread, search, the
 * idle pane, suggestions, the profile) is refetched rather than patched by hand. The server
 * answers 400 for an institution account, so the web never offers either on one.
 */
function useRelationAction(kind: "mute" | "block") {
  const t = useTranslations("rooker")
  const qc = useQueryClient()
  const set = useMutation({
    mutationFn: (target: RelationTarget) =>
      kind === "mute" ? RookerService.mute(target.uuid) : RookerService.block(target.uuid),
    onSettled: () => qc.invalidateQueries({ queryKey: rookerKeys.all }),
  })
  const unset = useMutation({
    mutationFn: (target: RelationTarget) =>
      kind === "mute" ? RookerService.unmute(target.uuid) : RookerService.unblock(target.uuid),
    onSettled: () => qc.invalidateQueries({ queryKey: rookerKeys.all }),
  })
  const { mutateAsync: setAsync } = set
  const { mutateAsync: unsetAsync } = unset

  const undo = useCallback(
    (target: RelationTarget) =>
      unsetAsync(target).then(
        () => toast(t(`toast.${kind}.off`, { name: target.name })),
        () => toast(t("toast.relationFailed"), "error"),
      ),
    [unsetAsync, kind, t],
  )

  // `mutateAsync` and promise handlers, not per-call callbacks: the refetch can unmount the very
  // menu that started the action, and callbacks of an unmounted component never run.
  const apply = useCallback(
    (target: RelationTarget) =>
      setAsync(target).then(
        () =>
          toast(t(`toast.${kind}.on`, { name: target.name }), "success", 7000, {
            action: { label: t("toast.undo"), onAction: () => void undo(target) },
          }),
        () => toast(t("toast.relationFailed"), "error"),
      ),
    [setAsync, undo, kind, t],
  )

  return { apply, undo, isPending: set.isPending || unset.isPending }
}

export const useMute = () => useRelationAction("mute")
export const useBlock = () => useRelationAction("block")

/** Denunciar: the existing moderation report, `rooker_post`. A repeat from the same reader updates theirs. */
export function useReport() {
  return useMutation({
    mutationFn: ({ postId, reason, detail }: { postId: number; reason: ReportReason; detail?: string }) =>
      RookerService.reportPost(postId, reason, detail),
  })
}

export function useUpdateProfile() {
  const uuid = useRookerUuid()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Omit<UpdateProfileBody, "uuid">) =>
      RookerService.updateProfile({ ...body, uuid: uuid! }),
    onSuccess: () => qc.invalidateQueries({ queryKey: rookerKeys.all }),
  })
}
