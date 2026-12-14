import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { BaseDto } from '@api/_utils/dto/base.dto';
import {
  POST_TYPES,
  REACTION_TYPES,
  ROOKER_INBOX_FILTERS,
} from '../types/rooker.types';
import { POLL_DURATIONS } from '../services/rooker-polls.service';
import type { PollDuration } from '../services/rooker-polls.service';
import type {
  RookerInboxFilter,
  RookerInstitution,
  RookerPostType,
  RookerReactionType,
} from '../types/rooker.types';
import {
  ROOKER_DISPLAY_DENSITIES,
  ROOKER_DISPLAY_INKS,
  ROOKER_DISPLAY_REACTIONS,
  ROOKER_DISPLAY_STYLES,
  ROOKER_INSTITUTIONS,
} from '../../../../_db/schema/SmartRotomRooker';

// Every @Body DTO extends BaseDto: `server` must survive ValidationPipe's
// forbidNonWhitelisted, and MinecraftMiddleware 403s any non-GET without it.

export const HANDLE_REGEX = /^[a-z0-9_]{3,32}$/;

export class FeedQueryDto {
  @ApiPropertyOptional({
    description:
      'Ignored. The viewer is the signed-in session (or none when anonymous).',
  })
  @IsOptional()
  @IsUUID()
  uuid?: string;

  @ApiPropertyOptional({ enum: ['parati', 'siguiendo'], default: 'parati' })
  @IsOptional()
  @IsIn(['parati', 'siguiendo'])
  tab?: 'parati' | 'siguiendo' = 'parati';

  @ApiPropertyOptional({
    enum: ['capture', 'battle', 'media'],
    description:
      'Optional filter by trino kind. Applies to both tabs; omitted = every kind.',
  })
  @IsOptional()
  @IsIn(['capture', 'battle', 'media'])
  type?: 'capture' | 'battle' | 'media';

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;
}

export class NewSinceQueryDto {
  @ApiProperty({
    minimum: 0,
    description: 'Highest non-pinned trino id the reader already has.',
  })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  since: number;

  @ApiPropertyOptional({ enum: ['parati', 'siguiendo'], default: 'parati' })
  @IsOptional()
  @IsIn(['parati', 'siguiendo'])
  tab?: 'parati' | 'siguiendo' = 'parati';

  @ApiPropertyOptional({
    enum: ['capture', 'battle', 'media'],
    description: 'Same trino-kind filter as the feed; omitted = every kind.',
  })
  @IsOptional()
  @IsIn(['capture', 'battle', 'media'])
  type?: 'capture' | 'battle' | 'media';
}

export class ViewerQueryDto {
  @ApiPropertyOptional({
    description:
      'Ignored. The viewer is the signed-in session (or none when anonymous).',
  })
  @IsOptional()
  @IsUUID()
  uuid?: string;
}

export class PollDto {
  @ApiProperty({
    type: [String],
    minItems: 2,
    maxItems: 4,
    description:
      'Two to four options of at most 40 characters. Blank options are dropped before the count is checked.',
  })
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(4)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  options: string[];

  @ApiProperty({ enum: POLL_DURATIONS, enumName: 'RookerPollDuration' })
  @IsIn(POLL_DURATIONS as readonly string[])
  duration: PollDuration;
}

/** The only place a trino's photo may live: what POST uploads hands back. */
export const ROOKER_MEDIA_URL_RE =
  /^\/uploads\/rooker\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

export class PlaceDto {
  @ApiPropertyOptional({
    maxLength: 40,
    description: 'A name the player gives the place',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  name?: string;

  @ApiProperty({ maxLength: 64, example: 'minecraft:overworld' })
  @IsString()
  @MaxLength(64)
  dimension: string;

  @ApiProperty({ minimum: -30000000, maximum: 30000000 })
  @IsInt()
  @Min(-30000000)
  @Max(30000000)
  x: number;

  @ApiProperty({ minimum: -4096, maximum: 4096 })
  @IsInt()
  @Min(-4096)
  @Max(4096)
  y: number;

  @ApiProperty({ minimum: -30000000, maximum: 30000000 })
  @IsInt()
  @Min(-30000000)
  @Max(30000000)
  z: number;
}

export class VoteDto extends BaseDto {
  @ApiProperty({
    minimum: 0,
    maximum: 3,
    description: 'Index of the chosen option',
  })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(3)
  option: number;
}

export class CreatePostDto extends BaseDto {
  @ApiProperty({ description: 'Author UUID' })
  @IsUUID()
  uuid: string;

  @ApiPropertyOptional({ maxLength: 280 })
  @IsOptional()
  @IsString()
  @MaxLength(280)
  text?: string;

  @ApiPropertyOptional({ enum: POST_TYPES, default: 'text' })
  @IsOptional()
  @IsIn(POST_TYPES as readonly string[])
  type?: RookerPostType = 'text';

  @ApiPropertyOptional({ description: 'Parent trino id — makes this a reply' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  parentId?: number;

  @ApiPropertyOptional({
    maxLength: 512,
    example: '/uploads/rooker/6f1c2b1e-0c1e-4b0a-9a53-1f0d8f6a2c11.jpg',
    description:
      'A photo from POST posts upload: only paths under /uploads/rooker/ are accepted.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  @Matches(ROOKER_MEDIA_URL_RE, {
    message: 'mediaUrl must be a path returned by the Rooker upload',
  })
  mediaUrl?: string;

  @ApiPropertyOptional({
    type: PlaceDto,
    description:
      'Lugar: where the player stands, read from the game. Counts as the trino’s one attachment.',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PlaceDto)
  place?: PlaceDto;

  @ApiPropertyOptional({ description: 'rotom_pokedex row id' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  captureId?: number;

  @ApiPropertyOptional({ description: 'rotom_replays row id' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  replayId?: number;

  @ApiPropertyOptional({ description: 'Trino id being quoted (Citar)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  quoteId?: number;

  @ApiPropertyOptional({
    type: PollDto,
    description:
      'Attach a poll. Counts as the trino’s one attachment (not with mediaUrl, captureId or replayId).',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PollDto)
  poll?: PollDto;

  @ApiPropertyOptional({
    enum: ROOKER_INSTITUTIONS,
    enumName: 'RookerInstitution',
    description:
      'Publish as this institution. 403 unless the session holds its role.',
  })
  @IsOptional()
  @IsIn(ROOKER_INSTITUTIONS as readonly string[])
  asInstitution?: RookerInstitution;
}

export class ActorDto extends BaseDto {
  @ApiProperty({ description: 'Acting user UUID' })
  @IsUUID()
  uuid: string;
}

export class ReactDto extends BaseDto {
  @ApiProperty({ description: 'Acting user UUID' })
  @IsUUID()
  uuid: string;

  @ApiProperty({ enum: REACTION_TYPES })
  @IsIn(REACTION_TYPES as readonly string[])
  type: RookerReactionType;
}

export class FollowDto extends BaseDto {
  @ApiProperty({ description: 'Follower UUID' })
  @IsUUID()
  uuid: string;

  @ApiProperty({ description: 'UUID being followed' })
  @IsUUID()
  targetUuid: string;
}

export class UpdateProfileDto extends BaseDto {
  @ApiProperty({ description: 'Owner UUID' })
  @IsUUID()
  uuid: string;

  @ApiPropertyOptional({ example: 'ash_ketchum', pattern: '^[a-z0-9_]{3,32}$' })
  @IsOptional()
  @IsString()
  @Matches(HANDLE_REGEX, {
    message: 'handle must match ^[a-z0-9_]{3,32}$',
  })
  handle?: string;

  @ApiPropertyOptional({ maxLength: 48 })
  @IsOptional()
  @IsString()
  @MaxLength(48)
  displayName?: string;

  @ApiPropertyOptional({ maxLength: 280 })
  @IsOptional()
  @IsString()
  @MaxLength(280)
  bio?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  link?: string;

  @ApiPropertyOptional({
    description: 'Species id — must be caught in the owner’s pokédex',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  partnerPokemonId?: number;

  @ApiPropertyOptional({
    type: [Number],
    maxItems: 8,
    description:
      'Vitrina: up to eight DIFFERENT rotom_pokedex row ids, in display order. Each must be a ' +
      'pokémon the caller caught (400 otherwise). An empty list goes back to the newest captures.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @IsInt({ each: true })
  @Min(1, { each: true })
  vitrina?: number[];
}

/** Pantalla, stored on the account. All four are required: it is one value, replaced whole. */
export class DisplayPrefsDto extends BaseDto {
  @ApiProperty({ enum: ROOKER_DISPLAY_STYLES })
  @IsIn(ROOKER_DISPLAY_STYLES as readonly string[])
  style: (typeof ROOKER_DISPLAY_STYLES)[number];

  @ApiProperty({ enum: ROOKER_DISPLAY_INKS })
  @IsIn(ROOKER_DISPLAY_INKS as readonly string[])
  ink: (typeof ROOKER_DISPLAY_INKS)[number];

  @ApiProperty({ enum: ROOKER_DISPLAY_DENSITIES })
  @IsIn(ROOKER_DISPLAY_DENSITIES as readonly string[])
  density: (typeof ROOKER_DISPLAY_DENSITIES)[number];

  @ApiProperty({ enum: ROOKER_DISPLAY_REACTIONS })
  @IsIn(ROOKER_DISPLAY_REACTIONS as readonly string[])
  reactions: (typeof ROOKER_DISPLAY_REACTIONS)[number];
}

/** Seguidores / Siguiendo: a page of one profile's follow graph. */
export class FollowListQueryDto {
  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;
}

export class ProfileQueryDto {
  @ApiPropertyOptional({
    description:
      'Ignored. The viewer is the signed-in session (or none when anonymous).',
  })
  @IsOptional()
  @IsUUID()
  viewer?: string;
}

export class MeQueryDto {
  @ApiPropertyOptional({
    description:
      'Ignored. The trainer is the signed-in session; a guest gets null.',
  })
  @IsOptional()
  @IsUUID()
  uuid?: string;
}

/** Mute / block: the actor is the session, only the target is named. */
export class RelationDto extends BaseDto {
  @ApiProperty({ description: 'UUID of the player to mute or block' })
  @IsUUID()
  targetUuid: string;
}

export class ProfilePostsQueryDto {
  @ApiPropertyOptional({
    enum: ['trinos', 'capturas', 'combates', 'media'],
    default: 'trinos',
  })
  @IsOptional()
  @IsIn(['trinos', 'capturas', 'combates', 'media'])
  tab?: 'trinos' | 'capturas' | 'combates' | 'media' = 'trinos';

  @ApiPropertyOptional({
    description:
      'Ignored. The viewer is the signed-in session (or none when anonymous).',
  })
  @IsOptional()
  @IsUUID()
  uuid?: string;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;
}

export class TrendsQueryDto {
  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;
}

export class SuggestionsQueryDto {
  @ApiPropertyOptional({
    description:
      'Ignored. The viewer is the signed-in session (or none when anonymous).',
  })
  @IsOptional()
  @IsUUID()
  uuid?: string;

  @ApiPropertyOptional({ default: 5, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 5;
}

export class SearchQueryDto {
  @ApiProperty({ description: 'Search term' })
  @IsString()
  @MaxLength(64)
  q: string;

  @ApiPropertyOptional({
    description:
      'Ignored. The viewer is the signed-in session (or none when anonymous).',
  })
  @IsOptional()
  @IsUUID()
  uuid?: string;
}

export class InboxQueryDto {
  @ApiPropertyOptional({
    description:
      'Ignored. The owner is the signed-in session; kept optional so older clients that still send it do not get a 400.',
  })
  @IsOptional()
  @IsUUID()
  uuid?: string;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;

  @ApiPropertyOptional({
    enum: ROOKER_INBOX_FILTERS,
    default: 'todas',
    description:
      'Which rows: everything, only @mentions, or only replies. Filtered on the server.',
  })
  @IsOptional()
  @IsIn(ROOKER_INBOX_FILTERS as readonly string[])
  kind?: RookerInboxFilter = 'todas';
}

/** Mark Rooker notifications read: the given ids, or all of the caller's Rooker rows. */
export class MarkRookerReadDto extends BaseDto {
  @ApiPropertyOptional({
    type: [Number],
    maxItems: 200,
    description:
      'Notification ids to mark read. Omit to mark every Rooker notification of the caller read (other apps in the bell are untouched).',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsInt({ each: true })
  @Min(1, { each: true })
  ids?: number[];
}

export class BookmarksQueryDto {
  @ApiPropertyOptional({
    description:
      'Ignored. The owner is the signed-in session; kept optional so older clients that still send it do not get a 400.',
  })
  @IsOptional()
  @IsUUID()
  uuid?: string;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;
}
