import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';
import { PaginationDto } from '@/common/dto/pagination.dto';
import {
  MEDIA_ITEM_KINDS,
  MEDIA_PROVIDERS,
} from '@/_db/schema/SmartRotomMedia';
import { MEDIA_LIMITS } from '../media.constants';

type Provider = (typeof MEDIA_PROVIDERS)[number];
type ItemKind = (typeof MEDIA_ITEM_KINDS)[number];

export class HistoryEntryDto {
  @ApiProperty({ enum: MEDIA_PROVIDERS })
  provider: Provider;

  @ApiProperty({ enum: MEDIA_ITEM_KINDS })
  itemKind: ItemKind;

  @ApiProperty()
  itemId: string;

  @ApiProperty({ type: Number, nullable: true })
  positionSec: number | null;

  @ApiProperty({ type: Number, nullable: true })
  durationSec: number | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Last time the item was watched',
  })
  watchedAt: string;
}

export class HistoryQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: MEDIA_PROVIDERS })
  @IsOptional()
  @IsIn(MEDIA_PROVIDERS)
  provider?: Provider;

  @ApiPropertyOptional({
    enum: ['true', 'false'],
    description:
      'true: only YouTube videos stopped between 5 and 95 % (Seguir viendo)',
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  resumable?: 'true' | 'false';
}

export class HistoryPageDto {
  @ApiProperty({ type: [HistoryEntryDto] })
  items: HistoryEntryDto[];

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  hasMore: boolean;

  @ApiProperty({ description: 'The caller paused history recording' })
  paused: boolean;
}

export class HistoryEntryResponseDto {
  @ApiProperty({ type: HistoryEntryDto, nullable: true })
  entry: HistoryEntryDto | null;
}

export class RecordHistoryDto extends BaseDto {
  @ApiProperty({ enum: MEDIA_PROVIDERS })
  @IsIn(MEDIA_PROVIDERS)
  provider: Provider;

  @ApiProperty({ enum: MEDIA_ITEM_KINDS })
  @IsIn(MEDIA_ITEM_KINDS)
  itemKind: ItemKind;

  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  itemId: string;

  @ApiPropertyOptional({ minimum: 0, description: 'Whole seconds' })
  @IsOptional()
  @IsInt()
  @Min(0)
  positionSec?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 86400 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(86400)
  durationSec?: number;
}

export class RecordHistoryResultDto {
  @ApiProperty({
    description: 'False while history is paused (nothing written)',
  })
  recorded: boolean;

  @ApiProperty()
  paused: boolean;
}

export class ImportHistoryItemDto {
  @ApiProperty({ enum: MEDIA_PROVIDERS })
  @IsIn(MEDIA_PROVIDERS)
  provider: Provider;

  @ApiProperty({ enum: MEDIA_ITEM_KINDS })
  @IsIn(MEDIA_ITEM_KINDS)
  itemKind: ItemKind;

  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  itemId: string;

  @ApiProperty({ type: String, format: 'date-time' })
  @IsISO8601()
  watchedAt: string;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  positionSec?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 86400 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(86400)
  durationSec?: number;
}

export class ImportHistoryDto extends BaseDto {
  @ApiProperty({
    type: [ImportHistoryItemDto],
    maxItems: MEDIA_LIMITS.import,
  })
  @IsArray()
  @ArrayMaxSize(MEDIA_LIMITS.import)
  @ValidateNested({ each: true })
  @Type(() => ImportHistoryItemDto)
  items: ImportHistoryItemDto[];
}

export class ImportHistoryResultDto {
  @ApiProperty()
  imported: number;

  @ApiProperty({ description: 'Items refused for a malformed id' })
  skipped: number;

  @ApiProperty({
    description:
      'History is paused: nothing was imported, keep the device copy',
  })
  paused: boolean;
}

export class ClearHistoryQueryDto {
  @ApiPropertyOptional({
    enum: MEDIA_PROVIDERS,
    description:
      'Clear only this app (youtube = MewTube, twitch = MewTwitch); omitted clears both',
  })
  @IsOptional()
  @IsIn(MEDIA_PROVIDERS)
  provider?: Provider;
}

export class ClearHistoryResultDto {
  @ApiProperty()
  deleted: number;
}
