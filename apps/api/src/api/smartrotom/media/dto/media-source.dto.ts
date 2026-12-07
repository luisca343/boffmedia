import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsString, Length } from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';
import {
  MEDIA_PROVIDERS,
  MEDIA_SOURCE_KINDS,
  MEDIA_SOURCE_TYPES,
} from '@/_db/schema/SmartRotomMedia';

export class MediaSourceDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ enum: MEDIA_PROVIDERS })
  provider: (typeof MEDIA_PROVIDERS)[number];

  @ApiProperty({ enum: MEDIA_SOURCE_TYPES })
  sourceType: (typeof MEDIA_SOURCE_TYPES)[number];

  @ApiProperty({
    description:
      'YouTube channel or playlist id, or the numeric Twitch user id',
  })
  externalId: string;

  @ApiProperty({ enum: MEDIA_SOURCE_KINDS })
  kind: (typeof MEDIA_SOURCE_KINDS)[number];

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'YouTube playlist the videos are read from',
  })
  feedPlaylistId: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: string;
}

export class CreateMediaSourceDto extends BaseDto {
  @ApiProperty({ enum: MEDIA_PROVIDERS })
  @IsIn(MEDIA_PROVIDERS)
  provider: (typeof MEDIA_PROVIDERS)[number];

  @ApiProperty({ enum: MEDIA_SOURCE_TYPES })
  @IsIn(MEDIA_SOURCE_TYPES)
  sourceType: (typeof MEDIA_SOURCE_TYPES)[number];

  @ApiProperty({
    description:
      'YouTube UC or PL id, or a Twitch login or numeric id (stored as the numeric id)',
    minLength: 1,
    maxLength: 64,
  })
  @IsString()
  @Length(1, 64)
  externalId: string;

  @ApiProperty({ enum: MEDIA_SOURCE_KINDS })
  @IsIn(MEDIA_SOURCE_KINDS)
  kind: (typeof MEDIA_SOURCE_KINDS)[number];
}
