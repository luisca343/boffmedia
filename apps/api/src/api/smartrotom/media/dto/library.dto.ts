import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Length } from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';
import { PaginationDto } from '@/common/dto/pagination.dto';
import {
  MEDIA_PROVIDERS,
  MEDIA_SAVED_KINDS,
} from '@/_db/schema/SmartRotomMedia';

export class MediaFollowDto {
  @ApiProperty({ enum: MEDIA_PROVIDERS })
  provider: (typeof MEDIA_PROVIDERS)[number];

  @ApiProperty({
    description: 'YouTube UC channel id, or the numeric Twitch user id',
  })
  channelId: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: string;
}

export class FollowQueryDto {
  @ApiPropertyOptional({ enum: MEDIA_PROVIDERS })
  @IsOptional()
  @IsIn(MEDIA_PROVIDERS)
  provider?: (typeof MEDIA_PROVIDERS)[number];
}

export class PutFollowDto extends BaseDto {
  @ApiProperty({ enum: MEDIA_PROVIDERS })
  @IsIn(MEDIA_PROVIDERS)
  provider: (typeof MEDIA_PROVIDERS)[number];

  @ApiProperty({
    description: 'YouTube UC channel id, or the numeric Twitch user id',
    minLength: 1,
    maxLength: 32,
  })
  @IsString()
  @Length(1, 32)
  channelId: string;
}

export class SavedVideoDto {
  @ApiProperty({ example: 'dQw4w9WgXcQ' })
  videoId: string;

  @ApiProperty({ enum: MEDIA_SAVED_KINDS })
  kind: (typeof MEDIA_SAVED_KINDS)[number];

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: string;
}

export class SavedQueryDto extends PaginationDto {
  @ApiProperty({ enum: MEDIA_SAVED_KINDS })
  @IsIn(MEDIA_SAVED_KINDS)
  kind: (typeof MEDIA_SAVED_KINDS)[number];
}

export class SavedVideosPageDto {
  @ApiProperty({ type: [SavedVideoDto] })
  items: SavedVideoDto[];

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  hasMore: boolean;
}

export class SavedStateDto {
  @ApiProperty()
  later: boolean;

  @ApiProperty()
  liked: boolean;
}
