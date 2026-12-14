import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { POST_TYPES, REACTION_TYPES } from '../types/rooker.types';
import {
  ROOKER_DISPLAY_DENSITIES,
  ROOKER_DISPLAY_INKS,
  ROOKER_DISPLAY_REACTIONS,
  ROOKER_DISPLAY_STYLES,
  ROOKER_INSTITUTIONS,
  ROOKER_NOTIFICATION_KINDS,
} from '../../../../_db/schema/SmartRotomRooker';
import type { RookerNotificationKind } from '../../../../_db/schema/SmartRotomRooker';

export class RookerReactionCountsEntity {
  @ApiProperty({ example: 3 }) heart: number;
  @ApiProperty({ example: 1 }) pokeball: number;
  @ApiProperty({ example: 0 }) choque: number;
  @ApiProperty({ example: 0 }) shiny: number;
  @ApiProperty({ example: 2 }) fuego: number;
}

export class RookerPostAuthorEntity {
  @ApiProperty() uuid: string;
  @ApiProperty({ example: 'Luisca' }) username: string;

  @ApiPropertyOptional({ nullable: true, example: 'luisca' })
  handle: string | null;

  @ApiPropertyOptional({ nullable: true }) displayName: string | null;
  @ApiPropertyOptional({ nullable: true }) partnerPokemonId: number | null;

  @ApiProperty({
    example: false,
    description:
      'True exactly when this is an institution house account (Gobierno, Liga Boff).',
  })
  isVerified: boolean;

  @ApiProperty({
    enum: ROOKER_INSTITUTIONS,
    enumName: 'RookerInstitution',
    nullable: true,
    description: 'The institution this account speaks for; null for a player.',
  })
  institution: (typeof ROOKER_INSTITUTIONS)[number] | null;
}

export class RookerPostCountsEntity {
  @ApiProperty({ example: 2 }) replies: number;
  @ApiProperty({ example: 1 }) retrinos: number;
  @ApiProperty({ type: RookerReactionCountsEntity })
  reactions: RookerReactionCountsEntity;
}

export class RookerPostViewerStateEntity {
  @ApiPropertyOptional({ enum: REACTION_TYPES, nullable: true })
  reaction: string | null;

  @ApiProperty({ example: false }) retrino: boolean;
  @ApiProperty({ example: false }) bookmark: boolean;
}

export class RookerPostCaptureEntity {
  @ApiProperty({ example: 25 }) pokemonId: number;
  @ApiProperty({ example: 'none' }) formId: string;
  @ApiProperty({ example: 'none' }) paletteId: string;

  @ApiProperty({
    example: false,
    description: 'Derived: paletteId !== "none".',
  })
  shiny: boolean;

  @ApiPropertyOptional({ nullable: true }) caughtAt: Date | null;
}

export class RookerPostBattleEntity {
  @ApiProperty({ example: 12 }) replayId: number;
  @ApiProperty() side1: string;
  @ApiProperty() side2: string;
  @ApiPropertyOptional({ nullable: true }) winner: string | null;
  @ApiPropertyOptional({ nullable: true }) createdAt: Date | null;
}

export class RookerPostPollEntity {
  @ApiProperty({ type: [String] }) options: string[];

  @ApiPropertyOptional({
    type: [Number],
    nullable: true,
    description:
      'Votes per option. Null until the viewer voted, the poll closed, or the viewer is the author.',
  })
  counts: number[] | null;

  @ApiPropertyOptional({ nullable: true, description: 'Null with counts.' })
  total: number | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Option the viewer picked; null = has not voted.',
  })
  myVote: number | null;

  @ApiProperty() expiresAt: Date;
  @ApiProperty({ example: false }) closed: boolean;
}

/**
 * RookerPostEntity and RookerPostQuoteEntity refer to each other. A class-typed property emits
 * `design:type` metadata that reads the class when the file loads, and RookerPostEntity is not
 * initialised yet at that point (ReferenceError at boot). Typing `post` through this interface
 * makes the metadata `Object`; Swagger still gets the real class from `type: () => …`.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface RookerQuotedPost extends RookerPostEntity {}

export class RookerPostQuoteEntity {
  @ApiProperty({
    example: false,
    description: 'True when the quoted trino is deleted, hidden or gone.',
  })
  missing: boolean;

  @ApiPropertyOptional({
    type: () => RookerPostEntity,
    nullable: true,
    description: 'One level deep: this trino has quote null.',
  })
  post: RookerQuotedPost | null;
}

export class RookerPostPlaceEntity {
  @ApiPropertyOptional({ maxLength: 40, example: 'Mi casa' }) name?: string;
  @ApiProperty({ maxLength: 64, example: 'minecraft:overworld' })
  dimension: string;
  @ApiProperty({ example: -120 }) x: number;
  @ApiProperty({ example: 64 }) y: number;
  @ApiProperty({ example: 310 }) z: number;
}

export class RookerUploadEntity {
  @ApiProperty({
    example: '/uploads/rooker/6f1c2b1e-0c1e-4b0a-9a53-1f0d8f6a2c11.jpg',
    description: 'Send this as mediaUrl when creating the trino.',
  })
  url: string;
}

export class RookerPostEntity {
  @ApiProperty({ example: 1 }) id: number;
  @ApiProperty({ type: RookerPostAuthorEntity }) author: RookerPostAuthorEntity;

  @ApiPropertyOptional({ nullable: true, maxLength: 280 })
  text: string | null;

  @ApiProperty({ enum: POST_TYPES, example: 'text' }) type: string;
  @ApiPropertyOptional({ nullable: true }) createdAt: Date | null;
  @ApiProperty({ example: false }) pinned: boolean;
  @ApiPropertyOptional({ nullable: true }) parentId: number | null;

  @ApiProperty({ type: RookerPostCountsEntity })
  counts: RookerPostCountsEntity;

  @ApiProperty({
    type: RookerPostViewerStateEntity,
    description:
      'Always present. Defaults (reaction:null, retrino:false, bookmark:false) when no viewer uuid was passed.',
  })
  me: RookerPostViewerStateEntity;

  @ApiPropertyOptional({ type: RookerPostCaptureEntity, nullable: true })
  capture: RookerPostCaptureEntity | null;

  @ApiPropertyOptional({ type: RookerPostBattleEntity, nullable: true })
  battle: RookerPostBattleEntity | null;

  @ApiPropertyOptional({ nullable: true }) mediaUrl: string | null;

  @ApiPropertyOptional({ type: RookerPostPlaceEntity, nullable: true })
  place: RookerPostPlaceEntity | null;

  @ApiPropertyOptional({ type: RookerPostQuoteEntity, nullable: true })
  quote: RookerPostQuoteEntity | null;

  @ApiPropertyOptional({ type: RookerPostPollEntity, nullable: true })
  poll: RookerPostPollEntity | null;

  @ApiPropertyOptional({
    nullable: true,
    example: 'luisca',
    description:
      'Handle of the followee whose retrino surfaced this post in the "siguiendo" feed; null otherwise.',
  })
  retrinoBy: string | null;
}

export class RookerFeedEntity {
  @ApiProperty({ type: [RookerPostEntity] }) items: RookerPostEntity[];
  @ApiProperty({ example: true }) hasMore: boolean;
}

export class RookerThreadEntity {
  @ApiProperty({
    type: RookerPostEntity,
    nullable: true,
    description:
      'Null when the trino was deleted but its replies survive (tombstone).',
  })
  post: RookerPostEntity | null;

  @ApiProperty({
    example: false,
    description: 'True when the trino was deleted; `post` is then null.',
  })
  deleted: boolean;

  @ApiProperty({ type: [RookerPostEntity] }) replies: RookerPostEntity[];
}

export class RookerNewPostsEntity {
  @ApiProperty({ example: 3 }) count: number;

  @ApiProperty({
    type: [RookerPostAuthorEntity],
    description: 'The newest up to three distinct authors, for the bar heads.',
  })
  authors: RookerPostAuthorEntity[];
}

export class RookerProfileCountsEntity {
  @ApiProperty({ example: 12 }) posts: number;
  @ApiProperty({ example: 4 }) followers: number;
  @ApiProperty({ example: 7 }) following: number;
}

export class RookerTrainerStatsEntity {
  @ApiProperty({
    example: 143,
    description: 'rotom_pokedex rows with caught_at',
  })
  captures: number;

  @ApiProperty({
    example: 3,
    description: 'caught rows with palette_id <> "none"',
  })
  shinies: number;

  @ApiProperty({
    example: 27,
    description: 'rotom_replays where side1|side2 = uuid',
  })
  battles: number;

  @ApiProperty({
    example: 12.4,
    description: 'distinct caught species / total species * 100, 1 decimal',
  })
  dexPct: number;
}

export class RookerVitrinaEntryEntity {
  @ApiProperty({ description: 'rotom_pokedex row id' }) registryId: number;
  @ApiProperty({ example: 25 }) pokemonId: number;
  @ApiProperty({ example: 'base' }) form: string;
  @ApiProperty({ example: 'none' }) palette: string;
  @ApiProperty({ example: false }) shiny: boolean;
}

export class RookerDisplayPrefsEntity {
  @ApiProperty({ enum: ROOKER_DISPLAY_STYLES }) style: string;
  @ApiProperty({ enum: ROOKER_DISPLAY_INKS }) ink: string;
  @ApiProperty({ enum: ROOKER_DISPLAY_DENSITIES }) density: string;
  @ApiProperty({ enum: ROOKER_DISPLAY_REACTIONS }) reactions: string;
}

export class RookerProfileEntity {
  @ApiProperty() uuid: string;
  @ApiProperty({ example: 'Luisca' }) username: string;
  @ApiProperty({ example: 'luisca' }) handle: string;
  @ApiPropertyOptional({ nullable: true }) displayName: string | null;
  @ApiPropertyOptional({ nullable: true }) bio: string | null;
  @ApiPropertyOptional({ nullable: true }) link: string | null;
  @ApiPropertyOptional({ nullable: true }) partnerPokemonId: number | null;
  @ApiProperty({
    enum: ROOKER_INSTITUTIONS,
    enumName: 'RookerInstitution',
    nullable: true,
  })
  institution: (typeof ROOKER_INSTITUTIONS)[number] | null;
  @ApiProperty({ example: false }) isVerified: boolean;
  @ApiPropertyOptional({ nullable: true }) createdAt: Date | null;

  @ApiProperty({
    type: [RookerVitrinaEntryEntity],
    description:
      'The curated shelf (up to 8) or, when none was chosen, the 8 newest captures. Empty for an official account.',
  })
  vitrina: RookerVitrinaEntryEntity[];

  @ApiProperty({
    example: false,
    description:
      'True when the player chose the shelf in Editar perfil; false when it is the 8 newest captures.',
  })
  vitrinaCurated: boolean;

  @ApiProperty({
    nullable: true,
    description: 'The trino pinned to the top of this profile’s Trinos tab.',
  })
  pinnedPostId: number | null;

  @ApiPropertyOptional({
    type: RookerDisplayPrefsEntity,
    nullable: true,
    description:
      'Pantalla stored on the account. Only on the player’s own profile; null = never saved.',
  })
  displayPrefs?: RookerDisplayPrefsEntity | null;

  @ApiProperty({ type: RookerProfileCountsEntity })
  counts: RookerProfileCountsEntity;

  @ApiProperty({ type: RookerTrainerStatsEntity })
  stats: RookerTrainerStatsEntity;

  @ApiProperty({ example: false }) isFollowedByMe: boolean;

  @ApiProperty({
    example: false,
    description: 'The viewer blocked this player (false for guests).',
  })
  viewerBlocked: boolean;

  @ApiProperty({
    example: false,
    description: 'The viewer muted this player and has not blocked them.',
  })
  viewerMuted: boolean;

  @ApiProperty({
    example: false,
    description: 'This player blocked the viewer.',
  })
  blockedYou: boolean;
}

export class RookerRelationEntity {
  @ApiProperty({ example: false }) viewerBlocked: boolean;
  @ApiProperty({ example: false }) viewerMuted: boolean;
}

export class RookerTrendEntity {
  @ApiProperty({ example: 'shiny' }) tag: string;
  @ApiProperty({ example: 8 }) posts: number;
}

export class RookerTrendListEntity {
  @ApiProperty({ type: [RookerTrendEntity] }) items: RookerTrendEntity[];
}

export class RookerSuggestionEntity {
  @ApiProperty() uuid: string;
  @ApiProperty() username: string;
  @ApiProperty() handle: string;
  @ApiPropertyOptional({ nullable: true }) displayName: string | null;
  @ApiPropertyOptional({ nullable: true }) partnerPokemonId: number | null;
  @ApiProperty({ example: 3 }) followers: number;
}

export class RookerSearchUserEntity extends RookerSuggestionEntity {
  @ApiProperty({
    example: false,
    description: 'Whether the reader follows this player; false for a guest.',
  })
  isFollowing: boolean;

  @ApiProperty({
    enum: ROOKER_INSTITUTIONS,
    enumName: 'RookerInstitution',
    nullable: true,
  })
  institution: (typeof ROOKER_INSTITUTIONS)[number] | null;

  @ApiProperty({ example: false }) isVerified: boolean;
}

export class RookerFollowListItemEntity extends RookerSearchUserEntity {}

export class RookerFollowListEntity {
  @ApiProperty({ type: [RookerFollowListItemEntity] })
  items: RookerFollowListItemEntity[];

  @ApiProperty({ example: false }) hasMore: boolean;
}

export class RookerProfilePinEntity {
  @ApiProperty({
    nullable: true,
    description:
      'The trino pinned on the profile AFTER the toggle; null = none.',
  })
  pinnedPostId: number | null;
}

export class RookerSuggestionListEntity {
  @ApiProperty({ type: [RookerSuggestionEntity] })
  items: RookerSuggestionEntity[];
}

export class RookerPlayingEntity {
  @ApiProperty({ type: RookerSuggestionEntity })
  profile: RookerSuggestionEntity;

  @ApiProperty({ enum: ['online', 'ingame'], example: 'ingame' })
  status: 'online' | 'ingame';

  @ApiProperty({
    example: false,
    description: 'Whether the viewer follows this player; false for a guest.',
  })
  isFollowing: boolean;
}

export class RookerTodayEntity {
  @ApiProperty({
    type: RookerPostEntity,
    nullable: true,
    description:
      'The top-level trino with the most reactions left in the last 24 h; null when none.',
  })
  top: RookerPostEntity | null;

  @ApiProperty({
    type: [RookerPlayingEntity],
    description:
      'Up to 6 connected players, followed first. Never the viewer or an institution.',
  })
  playing: RookerPlayingEntity[];
}

export class RookerSearchEntity {
  @ApiProperty({ type: [RookerSearchUserEntity] })
  users: RookerSearchUserEntity[];

  @ApiProperty({ type: [RookerPostEntity] }) posts: RookerPostEntity[];
  @ApiProperty({ type: [RookerTrendEntity] }) tags: RookerTrendEntity[];
}

export class RookerFollowResultEntity {
  @ApiProperty({ example: true, description: 'State AFTER the toggle' })
  following: boolean;

  @ApiProperty({
    example: 5,
    description: "Target's follower count after the toggle",
  })
  followers: number;
}

export class RookerNotificationActorEntity {
  @ApiProperty() uuid: string;
  @ApiProperty({ example: 'Luisca' }) username: string;
  @ApiPropertyOptional({ nullable: true, example: 'luisca' })
  handle: string | null;
  @ApiPropertyOptional({ nullable: true }) displayName: string | null;
}

/**
 * One inbox row. A reaction or retrino row stands for every such notification on one trino;
 * a reply, mention or follow is one notification; a row written before SL7 comes back as
 * kind `legacy` with its own title, body and link.
 */
export class RookerNotificationEntity {
  @ApiProperty({
    enum: [...ROOKER_NOTIFICATION_KINDS, 'legacy'],
    enumName: 'RookerNotificationRowKind',
    example: 'reaction',
  })
  kind: RookerNotificationKind | 'legacy';

  @ApiPropertyOptional({ nullable: true, example: 12 })
  postId: number | null;

  @ApiProperty({
    type: [RookerNotificationActorEntity],
    description: 'Up to three players behind the row, newest first.',
  })
  actors: RookerNotificationActorEntity[];

  @ApiProperty({
    example: 5,
    description:
      'How many players are behind the row (actors lists at most 3).',
  })
  actorCount: number;

  @ApiProperty({
    type: [Number],
    description:
      'The notification ids behind the row, unread first, at most 200: send them to POST notifications/read.',
  })
  ids: number[];

  @ApiProperty({
    description: 'False when any notification of the row is unread.',
  })
  isRead: boolean;

  @ApiPropertyOptional({ nullable: true, description: 'Newest member.' })
  createdAt: Date | null;

  @ApiPropertyOptional({ nullable: true, description: 'Legacy rows only.' })
  title: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Legacy rows, and the words of a reply or mention.',
  })
  body: string | null;

  @ApiPropertyOptional({
    nullable: true,
    example: '/smartrotom/rooker/trino/12',
    description: 'Legacy rows only.',
  })
  link: string | null;
}

export class RookerNotificationListEntity {
  @ApiProperty({ type: [RookerNotificationEntity] })
  items: RookerNotificationEntity[];

  @ApiProperty({ example: 4, description: 'Rows (groups) on the chosen tab.' })
  total: number;

  @ApiProperty({
    example: 2,
    description:
      'Unread Rooker rows (groups) of the caller, whatever the tab: the badge.',
  })
  unread: number;
}

export class RookerReadResultEntity {
  @ApiProperty({ example: true }) ok: boolean;
}

export class RookerDeleteResultEntity {
  @ApiProperty({ example: true }) ok: boolean;
  @ApiProperty({ example: 12 }) id: number;
}
