// Domain types for Rooker. Local to the module on purpose — apps/api must never
// import @boffmedia/shared (it breaks `nest start`).
import type {
  RookerDisplayPrefs,
  RookerInstitution,
  RookerPostPlace,
} from '../../../../_db/schema/SmartRotomRooker';

export type { RookerDisplayPrefs, RookerInstitution, RookerPostPlace };

export type RookerPostType = 'text' | 'media' | 'capture' | 'battle';
export type RookerReactionType =
  | 'heart'
  | 'pokeball'
  | 'choque'
  | 'shiny'
  | 'fuego';

export const POST_TYPES: readonly RookerPostType[] = [
  'text',
  'media',
  'capture',
  'battle',
];

export const REACTION_TYPES: readonly RookerReactionType[] = [
  'heart',
  'pokeball',
  'choque',
  'shiny',
  'fuego',
];

export interface ReactionCounts {
  heart: number;
  pokeball: number;
  choque: number;
  shiny: number;
  fuego: number;
}

export const emptyReactionCounts = (): ReactionCounts => ({
  heart: 0,
  pokeball: 0,
  choque: 0,
  shiny: 0,
  fuego: 0,
});

export interface PostAuthor {
  uuid: string;
  username: string;
  handle: string | null;
  displayName: string | null;
  partnerPokemonId: number | null;
  // isVerified is true exactly when the profile is an institution's house account.
  isVerified: boolean;
  institution: RookerInstitution | null;
}

export interface PostCounts {
  replies: number;
  retrinos: number;
  reactions: ReactionCounts;
}

export interface PostViewerState {
  reaction: RookerReactionType | null;
  retrino: boolean;
  bookmark: boolean;
}

export interface PostCapture {
  pokemonId: number;
  formId: string;
  paletteId: string;
  shiny: boolean;
  caughtAt: Date | null;
}

export interface PostBattle {
  replayId: number;
  side1: string;
  side2: string;
  winner: string | null;
  createdAt: Date | null;
}

/** Encuesta on a trino. `counts` and `total` are null until the viewer may see results. */
export interface PostPoll {
  options: string[];
  counts: number[] | null;
  total: number | null;
  /** Index of the option the viewer picked; null = has not voted (or a guest). */
  myVote: number | null;
  expiresAt: Date;
  closed: boolean;
}

/** The trino a trino quotes: one level deep. `post` is null when it is gone for this reader. */
export interface PostQuote {
  missing: boolean;
  post: PostView | null;
}

export interface PostView {
  id: number;
  author: PostAuthor;
  text: string | null;
  type: RookerPostType;
  createdAt: Date | null;
  pinned: boolean;
  parentId: number | null;
  counts: PostCounts;
  me: PostViewerState;
  capture: PostCapture | null;
  battle: PostBattle | null;
  mediaUrl: string | null;
  /** Lugar: null when the trino carries no place. */
  place: RookerPostPlace | null;
  /** Citar: null when the trino quotes nothing. */
  quote: PostQuote | null;
  /** Encuesta: null when the trino carries no poll. */
  poll: PostPoll | null;
  retrinoBy: string | null;
}

export interface ProfileCounts {
  posts: number;
  followers: number;
  following: number;
}

// Derived from real data every time — nothing here is stored on the profile.
export interface TrainerStats {
  captures: number;
  shinies: number;
  battles: number;
  dexPct: number;
}

/** Most pokémon the Vitrina shelf holds. */
export const VITRINA_MAX = 8;

/**
 * One slot of the profile shelf, resolved from a rotom_pokedex row. `shiny` is derived like
 * everywhere else: a registry row is shiny when its palette is anything other than `none`.
 */
export interface VitrinaEntry {
  registryId: number;
  pokemonId: number;
  form: string;
  palette: string;
  shiny: boolean;
}

export interface ProfileView {
  uuid: string;
  username: string;
  handle: string;
  displayName: string | null;
  bio: string | null;
  link: string | null;
  partnerPokemonId: number | null;
  institution: RookerInstitution | null;
  isVerified: boolean;
  createdAt: Date | null;
  /** The curated shelf (or the 8 newest captures when none was chosen); empty for an institution. */
  vitrina: VitrinaEntry[];
  /** True when the player chose the shelf themselves; false = it is the newest captures. */
  vitrinaCurated: boolean;
  /** The trino pinned to the top of this profile's Trinos tab, if any. */
  pinnedPostId: number | null;
  /** Pantalla, stored on the account. Present only on the player's own profile (null = never saved). */
  displayPrefs?: RookerDisplayPrefs | null;
  counts: ProfileCounts;
  stats: TrainerStats;
  isFollowedByMe: boolean;
  /** The viewer blocked this player. False for a guest and on your own profile. */
  viewerBlocked: boolean;
  /** The viewer muted this player (and has not blocked them). */
  viewerMuted: boolean;
  /** This player blocked the viewer. */
  blockedYou: boolean;
}

export interface TrendItem {
  tag: string;
  posts: number;
}

export interface SuggestionItem {
  uuid: string;
  username: string;
  handle: string;
  displayName: string | null;
  partnerPokemonId: number | null;
  followers: number;
}

/** A search row: the suggestion plus whether the reader already follows the player. */
export interface SearchUserItem extends SuggestionItem {
  isFollowing: boolean;
  /** Set for an institution's house account; the web draws the seal from `isVerified`. */
  institution: RookerInstitution | null;
  isVerified: boolean;
}

/** A row of a followers / following list: who, whether they are official, and the reader's follow state. */
export type FollowListItem = SearchUserItem;

export interface SearchResult {
  users: SearchUserItem[];
  posts: PostView[];
  tags: TrendItem[];
}

// A post row as it surfaced in a feed: `surfacedAt` is the retrino timestamp when
// the row is in the timeline because a followee retrinoed it, otherwise the post's
// own createdAt. `retrinoByUuid` resolves to a handle during hydration.
export interface FeedRow {
  postId: number;
  surfacedAt: Date;
  retrinoByUuid: string | null;
}

/** The Rooker inbox tabs. `menciones` and `respuestas` filter by kind on the server. */
export const ROOKER_INBOX_FILTERS = [
  'todas',
  'menciones',
  'respuestas',
] as const;
export type RookerInboxFilter = (typeof ROOKER_INBOX_FILTERS)[number];
