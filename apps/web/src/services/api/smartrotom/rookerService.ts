import {
  apiAuthedAutoGET,
  orThrow,
  rotomGETOrThrow,
  rotomAuthedGETOrThrow,
  rotomAuthedPOSTOrThrow,
  rotomAuthedPATCHOrThrow,
  rotomAuthedDELETEOrThrow,
  rotomMultipartPOSTOrThrow,
} from "@/services/boffAPI"

// The timeline is public, but every read goes through the authed client: a
// signed-in reader sends the Bearer and the API takes the viewer (bookmarked,
// reaction and follow flags) from it; a guest sends an empty Bearer and reads
// anonymously. No read sends a `uuid` — the server ignores it. Writes carry the
// Bearer too: the API takes the acting player from the token, so the `uuid` still
// sent in these bodies is ignored server-side.

/**
 * Rooker — the social nest.
 *
 * Every non-GET here goes through `rotomPOST/PATCH/DELETE`, which inject
 * `body.server = MC_WORLD`; without it `MinecraftMiddleware` 403s the call.
 * Do not hand-roll a `fetch` against these routes.
 *
 * Note the envelopes: every *list* route answers `{ items, … }`, never a bare array —
 * the feed is paged and had to carry `hasMore`, and the rest followed for consistency.
 * The hooks unwrap `.items`, so screens still see plain arrays.
 *
 * The types mirror the API's entities in `app/smartrotom/rooker/_types` rather than
 * importing from `@boffmedia/shared`, so the timeline compiles before the next
 * `pnpm generate:shared` run.
 */
import type {
  FeedChip,
  FeedTab,
  FollowListKind,
  ProfileTab,
  RookerDisplay,
  RookerFeed,
  RookerFollowListPage,
  RookerFollowResult,
  RookerInstitution,
  RookerNewTrinos,
  NotificationTab,
  RookerNotificationList,
  RookerOwnBan,
  RookerPost,
  RookerPostDetail,
  RookerProfile,
  RookerRelation,
  RookerSearchResults,
  RookerSuggestion,
  RookerToday,
  RookerTrend,
} from "@/app/smartrotom/rooker/_types"
import type { RookerPlace } from "@/app/smartrotom/rooker/_utils/place"
import type { ReactionType } from "@/app/smartrotom/rooker/_utils/reactions"
import { ModerationService, type ReportAcknowledgement, type ReportReason } from "@/services/api/boffmedia/moderationService"

export interface CreatePostBody {
  uuid: string
  text?: string
  type: RookerPost["type"]
  parentId?: number
  /** A path returned by `uploadPhoto`; the API refuses any other. */
  mediaUrl?: string
  /** Lugar: counts as the trino's one attachment. */
  place?: RookerPlace
  captureId?: number
  replayId?: number
  /** Citar: the trino being quoted. A quote may sit next to one attachment. */
  quoteId?: number
  /** Encuesta: counts as the trino's one attachment; the question is `text`. */
  poll?: { options: string[]; duration: "1d" | "3d" | "1w" }
  /** Publish as this institution. Display-gated here, role-checked (403) by the server. */
  asInstitution?: RookerInstitution
}

export interface UpdateProfileBody {
  uuid: string
  handle?: string
  displayName?: string
  bio?: string
  link?: string
  partnerPokemonId?: number | null
  /** Vitrina: up to eight different own caught registry row ids, in display order. `[]` clears it. */
  vitrina?: number[]
}

const qs = (params: Record<string, string | number | undefined | null>) => {
  const search = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") search.append(k, String(v))
  }
  const s = search.toString()
  return s ? `?${s}` : ""
}

export class RookerService {
  // ── Timeline ───────────────────────────────────────────────────────────────
  static getFeed(params: {
    tab?: FeedTab
    /** Only trinos of this kind (the chips under the tabs); omitted = all. */
    type?: Exclude<FeedChip, "todo">
    limit?: number
    offset?: number
  }): Promise<RookerFeed> {
    return rotomAuthedGETOrThrow<RookerFeed>(`/rooker/feed${qs(params)}`)
  }

  static getPost(id: number): Promise<RookerPostDetail> {
    return rotomAuthedGETOrThrow<RookerPostDetail>(`/rooker/posts/${id}`)
  }

  static createPost(body: CreatePostBody): Promise<RookerPost> {
    return rotomAuthedPOSTOrThrow<RookerPost>("/rooker/posts", body)
  }

  /** Foto: stores the image and answers the path to send as `mediaUrl`. Multipart, so the shared helper adds `server` and the Bearer. */
  static uploadPhoto(image: File): Promise<{ url: string }> {
    return rotomMultipartPOSTOrThrow<{ url: string }>("/rooker/uploads", {}, { image })
  }

  static deletePost(id: number, uuid: string): Promise<{ ok: boolean; id: number }> {
    return rotomAuthedDELETEOrThrow<{ ok: boolean; id: number }>(`/rooker/posts/${id}`, { uuid })
  }

  /**
   * Undo a delete. The route takes the author from the session; the body still carries the
   * uuid because the API validates it as every other write does, then ignores it.
   * Answers with the restored trino.
   */
  static restorePost(id: number, uuid: string): Promise<RookerPost> {
    return rotomAuthedPOSTOrThrow<RookerPost>(`/rooker/posts/${id}/restore`, { uuid })
  }

  /**
   * Fijar en el nido / Quitar de lo alto: toggles the pin on an institution's trino. Staff of
   * that institution only (the server answers 403 to anyone else). Answers with the trino.
   */
  static togglePin(id: number, uuid: string): Promise<RookerPost> {
    return rotomAuthedPOSTOrThrow<RookerPost>(`/rooker/posts/${id}/pin`, { uuid })
  }

  /**
   * Fijar en tu perfil / Quitar: pins the reader's own top-level trino to their profile (or
   * unpins it when it already is the pinned one). Answers with what is pinned AFTER the toggle.
   */
  static toggleProfilePin(id: number, uuid: string): Promise<{ pinnedPostId: number | null }> {
    return rotomAuthedPOSTOrThrow<{ pinnedPostId: number | null }>(`/rooker/posts/${id}/profile-pin`, { uuid })
  }

  /**
   * «N trinos nuevos»: how many top-level trinos newer than `since` (the highest non-pinned
   * id the reader has) are on the tab. Read on window focus and on a manual refresh only.
   */
  static getNewSince(params: {
    since: number
    tab: FeedTab
    type?: Exclude<FeedChip, "todo">
  }): Promise<RookerNewTrinos> {
    return rotomAuthedGETOrThrow<RookerNewTrinos>(`/rooker/feed/new${qs(params)}`)
  }

  // ── Engagement. All three toggle, and all three answer with the whole post,
  //    so the caller never has to reconstruct the new counts itself. ──────────
  static react(id: number, uuid: string, type: ReactionType): Promise<RookerPost> {
    return rotomAuthedPOSTOrThrow<RookerPost>(`/rooker/posts/${id}/react`, { uuid, type })
  }

  static retrino(id: number, uuid: string): Promise<RookerPost> {
    return rotomAuthedPOSTOrThrow<RookerPost>(`/rooker/posts/${id}/retrino`, { uuid })
  }

  /** One final vote (409 when already voted or closed). Answers with the trino, results now visible. */
  static vote(id: number, option: number): Promise<RookerPost> {
    return rotomAuthedPOSTOrThrow<RookerPost>(`/rooker/posts/${id}/vote`, {
      option,
    })
  }

  static bookmark(id: number, uuid: string): Promise<RookerPost> {
    return rotomAuthedPOSTOrThrow<RookerPost>(`/rooker/posts/${id}/bookmark`, { uuid })
  }

  /** The session's own bookmarks: the owner comes from the token, not the query. */
  static getBookmarks(params: { limit?: number; offset?: number } = {}): Promise<RookerFeed> {
    return rotomAuthedGETOrThrow<RookerFeed>(`/rooker/bookmarks${qs(params)}`)
  }

  // ── The social graph ───────────────────────────────────────────────────────
  /**
   * The reader's own profile. Needed because the session carries a uuid and every
   * profile route is addressed by *handle* — and the two do not map 1:1 (the seeder
   * suffixes colliding handles), so it has to be asked for, not derived.
   * Resolves to `null` for a trainer with no Rooker profile yet. The trainer is the session:
   * the server reads it from the token, so nothing is sent.
   */
  static getMe(): Promise<RookerProfile | null> {
    return rotomAuthedGETOrThrow<RookerProfile | null>("/rooker/me")
  }

  static follow(uuid: string, targetUuid: string): Promise<RookerFollowResult> {
    return rotomAuthedPOSTOrThrow<RookerFollowResult>("/rooker/follow", { uuid, targetUuid })
  }

  static getProfile(handle: string): Promise<RookerProfile> {
    return rotomAuthedGETOrThrow<RookerProfile>(`/rooker/profile/${handle}`)
  }

  static getProfilePosts(
    handle: string,
    params: { tab?: ProfileTab; limit?: number; offset?: number } = {},
  ): Promise<RookerFeed> {
    return rotomAuthedGETOrThrow<RookerFeed>(`/rooker/profile/${handle}/posts${qs(params)}`)
  }

  static updateProfile(body: UpdateProfileBody): Promise<RookerProfile> {
    return rotomAuthedPATCHOrThrow<RookerProfile>("/rooker/profile", body)
  }

  /** Seguidores / Siguiendo of a profile, newest first; every row carries the reader's own follow state. */
  static getFollowList(
    handle: string,
    kind: FollowListKind,
    params: { limit?: number; offset?: number } = {},
  ): Promise<RookerFollowListPage> {
    const route = kind === "seguidores" ? "followers" : "following"
    return rotomAuthedGETOrThrow<RookerFollowListPage>(`/rooker/profile/${handle}/${route}${qs(params)}`)
  }

  /** Pantalla on the account: the four values are replaced together. The actor is the session. */
  static saveDisplayPrefs(prefs: RookerDisplay): Promise<RookerDisplay> {
    return rotomAuthedPATCHOrThrow<RookerDisplay>("/rooker/profile/display", prefs)
  }

  // ── Safety: mute, block, report, own sanction ─────────────────────────────
  // The actor is the session; only the target is sent. Institution accounts answer 400.
  static block(targetUuid: string): Promise<RookerRelation> {
    return rotomAuthedPOSTOrThrow<RookerRelation>("/rooker/block", { targetUuid })
  }

  static unblock(targetUuid: string): Promise<RookerRelation> {
    return rotomAuthedDELETEOrThrow<RookerRelation>("/rooker/block", { targetUuid })
  }

  static mute(targetUuid: string): Promise<RookerRelation> {
    return rotomAuthedPOSTOrThrow<RookerRelation>("/rooker/mute", { targetUuid })
  }

  static unmute(targetUuid: string): Promise<RookerRelation> {
    return rotomAuthedDELETEOrThrow<RookerRelation>("/rooker/mute", { targetUuid })
  }

  /** The existing moderation report (content_type rooker_post); works from the in-game session too. */
  static reportPost(postId: number, reason: ReportReason, detail?: string): Promise<ReportAcknowledgement> {
    return orThrow(ModerationService.report({ contentType: "rooker_post", contentId: String(postId), reason, detail }))
  }

  /** The reader's own live content ban, to say «Sancionado» before they try to post. */
  static getOwnBan(): Promise<RookerOwnBan> {
    return orThrow(apiAuthedAutoGET<RookerOwnBan>("/moderation/me/content-ban"))
  }

  // ── Discovery ──────────────────────────────────────────────────────────────
  static getTrends(limit = 6): Promise<{ items: RookerTrend[] }> {
    return rotomGETOrThrow<{ items: RookerTrend[] }>(`/rooker/trends${qs({ limit })}`)
  }

  static getSuggestions(limit = 3): Promise<{ items: RookerSuggestion[] }> {
    return rotomAuthedGETOrThrow<{ items: RookerSuggestion[] }>(`/rooker/suggestions${qs({ limit })}`)
  }

  /** The idle pane's two live blocks. Read when the pane opens, never on a timer. */
  static getToday(): Promise<RookerToday> {
    return rotomAuthedGETOrThrow<RookerToday>("/rooker/today")
  }

  static search(q: string): Promise<RookerSearchResults> {
    return rotomAuthedGETOrThrow<RookerSearchResults>(`/rooker/search${qs({ q })}`)
  }

  /**
   * The inbox: Rooker's rows of `rotom_notifications` grouped per trino and filtered by
   * kind on the server, with the unread count the rail badge shows.
   */
  static getNotifications(
    params: { kind?: NotificationTab; limit?: number; offset?: number } = {},
  ): Promise<RookerNotificationList> {
    return rotomAuthedGETOrThrow<RookerNotificationList>(`/rooker/notifications${qs(params)}`)
  }

  /**
   * Marks the session's own Rooker notifications read: the given ids, or all of them. It
   * only ever touches Rooker's rows, so «Marcar todas como leídas» leaves every other
   * app's bell row unread (the shared read-all would clear them).
   */
  static markNotificationsRead(ids?: number[]): Promise<{ ok: boolean }> {
    return rotomAuthedPOSTOrThrow<{ ok: boolean }>("/rooker/notifications/read", ids ? { ids } : {})
  }
}
