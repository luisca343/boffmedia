import type {
  RookerFeedEntity,
  RookerFollowResultEntity,
  RookerNotificationEntity,
  RookerPostAuthorEntity,
  RookerPostBattleEntity,
  RookerPostCaptureEntity,
  RookerPostCountsEntity,
  RookerPostEntity,
  RookerProfileEntity,
  RookerSearchEntity,
  RookerSuggestionEntity,
  RookerTrendEntity,
} from "@boffmedia/shared"
import type { ReactionCounts, ReactionType } from "../_utils/reactions"
import type { RookerDisplay } from "../_utils/display"
import type { RookerPlace } from "../_utils/place"

export type PostType = "text" | "media" | "capture" | "battle"

/**
 * The official accounts (Gobierno, Liga Boff). Restated as a plain union so the wire's
 * generated enum does not leak into the screens; `null` is an ordinary player.
 */
export type RookerInstitution = "gobierno" | "liga"

/**
 * A trainer as the timeline shows them.
 *
 * The avatar is NOT stored: it is `f(uuid)` through Crafatar, because a SmartRotom
 * user is a Minecraft account and their skin is already their face everywhere else on
 * the server. What the reader *chooses* is `partnerPokemonId` — the Pokémon that
 * tints their profile banner and rides beside their name. It is validated against
 * their own Pokédex, so it is a real capture, not a costume.
 */
export interface RookerAuthor
  extends Omit<RookerPostAuthorEntity, "handle" | "displayName" | "partnerPokemonId" | "institution"> {
  /** Set when this is an institution's house account: seal and institution glyph, no Minecraft head. */
  institution: RookerInstitution | null
  /**
   * Null until the trainer has a Rooker profile. Every existing `rotom_user` is
   * seeded with one, but a player who joins the server tomorrow appears in the graph
   * before they appear in Rooker — so the timeline must render a handle-less author
   * rather than crash on one.
   */
  handle: string | null
  displayName: string | null
  partnerPokemonId: number | null
}

export interface RookerCapture extends Omit<RookerPostCaptureEntity, "caughtAt"> {
  caughtAt: string | null
}

export interface RookerBattle extends Omit<RookerPostBattleEntity, "winner" | "createdAt"> {
  winner: string | null
  /**
   * The wire's `createdAt` is `Date | null` (a battle whose replay predates the join,
   * or import gaps), so this must stay nullable. `BattleCard.tsx`'s `relTime()` call
   * is null-safe.
   */
  createdAt: string | null
}

export interface RookerPostCounts extends Omit<RookerPostCountsEntity, "reactions"> {
  reactions: ReactionCounts
}

/**
 * What the *reader* has done to this post. Always present — the API defaults it to
 * all-false rather than omitting it, so no call site has to guard.
 */
export interface RookerPostMe {
  reaction: ReactionType | null
  retrino: boolean
  bookmark: boolean
}

/** Encuesta on a trino. `counts` and `total` stay null until the reader may see results. */
export interface RookerPoll {
  options: string[]
  counts: number[] | null
  total: number | null
  /** Index of the option the reader picked; null = has not voted. */
  myVote: number | null
  expiresAt: string
  closed: boolean
}

/** The trino a trino quotes. `post` is null (and `missing` true) when it is gone for this reader. */
export interface RookerQuote {
  missing: boolean
  post: RookerPost | null
}

export interface RookerPost
  extends Omit<
    RookerPostEntity,
    | "author"
    | "text"
    | "type"
    | "createdAt"
    | "parentId"
    | "counts"
    | "me"
    | "capture"
    | "battle"
    | "mediaUrl"
    | "place"
    | "quote"
    | "poll"
    | "retrinoBy"
  > {
  author: RookerAuthor
  text: string | null
  /** Same values as the generated `RookerPostEntity.type` enum, restated as a plain union. */
  type: PostType
  /**
   * The wire's `createdAt` is `Date | null`, not always a string. `AuthorLine.tsx`
   * (the one place a post's `createdAt` reaches a typed prop) accepts
   * `string | null`; its `relTime()`/`dateTime` use is null-safe.
   */
  createdAt: string | null
  parentId: number | null
  counts: RookerPostCounts
  me: RookerPostMe
  capture: RookerCapture | null
  battle: RookerBattle | null
  mediaUrl: string | null
  /** Lugar: where the author stood, as read from the game; null when the trino carries none. */
  place: RookerPlace | null
  /** Citar: the quoted trino, one level deep; null when this trino quotes nothing. */
  quote: RookerQuote | null
  /** Encuesta: null when the trino carries no poll. */
  poll: RookerPoll | null
  /** Set when the post surfaced because someone the reader follows retrinoed it. */
  retrinoBy: string | null
}

// Same shape as generated `RookerThreadEntity` — spelled out rather than aliased so its two
// fields stay the app's own (already-aligned) `RookerPost`, not the raw entity.
export interface RookerPostDetail {
  /** Null when the trino was deleted but its replies survive: the pane shows a tombstone. */
  post: RookerPost | null
  /** True when the trino was deleted (`post` is then null). */
  deleted: boolean
  replies: RookerPost[]
}

/** «N trinos nuevos»: the count and up to three authors for the bar's heads. */
export interface RookerNewTrinos {
  count: number
  authors: RookerAuthor[]
}

/** The API pages every post list. `hasMore` drives "load more"; it is not a count. */
export interface RookerFeed extends Omit<RookerFeedEntity, "items"> {
  items: RookerPost[]
}

/**
 * One slot of the profile shelf, resolved by the server from a Pokédex registry row (`palette`
 * is the registry's `paletteId`; `shiny` is derived from it). Restated here because the
 * generated entity is not part of the shared package until the next `pnpm generate:shared`.
 */
export interface RookerVitrinaEntry {
  registryId: number
  pokemonId: number
  form: string
  palette: string
  shiny: boolean
}

export interface RookerProfile
  extends Omit<
    RookerProfileEntity,
    "displayName" | "bio" | "link" | "partnerPokemonId" | "createdAt" | "counts" | "stats" | "institution" | "vitrina" | "vitrinaCurated" | "pinnedPostId" | "displayPrefs"
  > {
  /** The curated shelf, or the 8 newest captures when none was chosen. Empty for an official account. */
  vitrina: RookerVitrinaEntry[]
  /** True when the reader chose the shelf in Editar perfil; false = it is the newest captures. */
  vitrinaCurated: boolean
  /** The trino pinned to the top of this profile's Trinos tab. */
  pinnedPostId: number | null
  /** Pantalla stored on the account. Only on the reader's own profile; `null` = never saved. */
  displayPrefs?: RookerDisplay | null
  /** Set when this profile is an institution's house account (it also carries `isVerified`). */
  institution: RookerInstitution | null
  displayName: string | null
  bio: string | null
  link: string | null
  partnerPokemonId: number | null
  /** The wire's `createdAt` is `Date | null`. `joinedAt()` (the only reader, in
   * `[handle]/page.tsx`) is null-safe. */
  createdAt: string | null
  counts: {
    posts: number
    followers: number
    following: number
  }
  /** Derived from the Pokédex registry and the replay log — never invented. */
  stats: {
    captures: number
    shinies: number
    battles: number
    dexPct: number
  }
  /** The reader blocked this player (false for guests and on your own page). */
  viewerBlocked: boolean
  /** The reader muted this player and has not blocked them. */
  viewerMuted: boolean
  /** This player blocked the reader. */
  blockedYou: boolean
}

export type RookerTrend = RookerTrendEntity

/** What mute and block answer: the pair's state after the call. */
export interface RookerRelation {
  viewerBlocked: boolean
  viewerMuted: boolean
}

/** «Sancionado»: the reader's own live content ban (`expiresAt` null = indefinite). */
export interface RookerOwnBan {
  banned: boolean
  reason?: string
  expiresAt?: string | null
}

/** The state AFTER the toggle, so the caller never has to guess which way it flipped. */
export type RookerFollowResult = RookerFollowResultEntity

export interface RookerSuggestion
  extends Omit<RookerSuggestionEntity, "displayName" | "partnerPokemonId"> {
  displayName: string | null
  partnerPokemonId: number | null
  /** Not on the wire suggestion: suggestions never list institution accounts. */
  isVerified?: boolean
  /** Only on follow-list rows, where an official account can appear. */
  institution?: RookerInstitution | null
}

/** A search-result trainer: the suggestion plus whether the reader already follows them. */
export interface RookerSearchUser extends RookerSuggestion {
  isFollowing: boolean
}

/** A row of Seguidores / Siguiendo: the reader's follow state is on the row. */
export interface RookerFollowListItem extends RookerSearchUser {
  institution: RookerInstitution | null
  isVerified: boolean
}

export type FollowListKind = "seguidores" | "siguiendo"

/** One page of a follow list. `hasMore` drives «Ver más». */
export interface RookerFollowListPage {
  items: RookerFollowListItem[]
  hasMore: boolean
}

/** A connected player in «Jugando ahora»: who, where they are, and whether the reader follows them. */
export interface RookerPlaying {
  profile: RookerSuggestion
  status: "online" | "ingame"
  isFollowing: boolean
}

/** «Hoy en el nido»: the top trino of the last 24 h (null when none) and who is connected now. */
export interface RookerToday {
  top: RookerPost | null
  playing: RookerPlaying[]
}

export interface RookerSearchResults extends Omit<RookerSearchEntity, "users" | "posts" | "tags"> {
  users: RookerSearchUser[]
  posts: RookerPost[]
  tags: RookerTrend[]
}

/** Everything a row says it is about; `legacy` rows were written before notifications carried a kind. */
export type RookerNotificationKind = "reaction" | "retrino" | "reply" | "follow" | "mention" | "legacy"

/** One of the (at most three) players behind an inbox row. */
export interface RookerNotificationActor {
  uuid: string
  username: string
  handle: string | null
  displayName: string | null
}

/**
 * One inbox row: a reaction or retrino row stands for everyone who did it to one trino,
 * every other kind is a single notification. `ids` are the notifications behind the row
 * (what «opening» it marks read). `title`/`body`/`link` come back for legacy rows only,
 * plus `body` for a reply or mention (the words, as a preview).
 */
export interface RookerNotification
  extends Omit<
    RookerNotificationEntity,
    "kind" | "postId" | "actors" | "createdAt" | "title" | "body" | "link"
  > {
  kind: RookerNotificationKind
  postId: number | null
  actors: RookerNotificationActor[]
  /** The wire's `createdAt` is nullable (`Date | null`); `relTime()` already guards it. */
  createdAt: string | null
  title: string | null
  body: string | null
  link: string | null
}

/** A page of the inbox plus the server's unread count (the rail badge reads it, never a guess). */
export interface RookerNotificationList {
  items: RookerNotification[]
  total: number
  unread: number
}

/** The inbox tabs: `todas`, `menciones` and `respuestas` are filtered on the server. */
export type NotificationTab = "todas" | "menciones" | "respuestas"

export type ProfileTab = "trinos" | "capturas" | "combates" | "media"
export type FeedTab = "parati" | "siguiendo"

/**
 * The type chips under the nido tabs. `todo` is no filter; the other three are the
 * `type` the API accepts on the feed. The tab stays `parati | siguiendo` on the wire
 * (the UI calls them "Todo el nido" and "Siguiendo").
 */
export type FeedChip = "todo" | "capture" | "battle" | "media"

/**
 * What the reading pane shows, as the `p` search param addresses it
 * (`t:<id>` a thread, `u:<handle>` a profile, `l:<handle>:seguidores|siguiendo` a follow list). Parsed and written by `_utils/paneParam.ts`.
 */
export type Pane =
  | { kind: "thread"; id: number }
  | { kind: "profile"; handle: string }
  | { kind: "list"; handle: string; tab: FollowListKind }

/** The reader's four display preferences (Pantalla). Defined with its defaults in `_utils/display.ts`. */
export type { RookerDisplay } from "../_utils/display"
