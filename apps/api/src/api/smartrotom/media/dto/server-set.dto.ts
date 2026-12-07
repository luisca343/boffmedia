import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MEDIA_SOURCE_KINDS } from '@/_db/schema/SmartRotomMedia';

export class PlayerRefDto {
  @ApiProperty({ description: 'Minecraft uuid' })
  uuid: string;

  @ApiProperty({ description: 'In-game name' })
  name: string;
}

export class ServerVideoDto {
  @ApiProperty()
  videoId: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  channelId: string;

  @ApiProperty()
  channelTitle: string;

  @ApiProperty()
  thumbnailUrl: string;

  @ApiProperty({ type: String, format: 'date-time' })
  publishedAt: string;

  @ApiProperty({ description: 'Length in seconds; 0 for live or upcoming' })
  durationSec: number;

  @ApiProperty({ enum: MEDIA_SOURCE_KINDS })
  kind: (typeof MEDIA_SOURCE_KINDS)[number];
}

export class ServerRailsDto {
  @ApiPropertyOptional({ type: ServerVideoDto, nullable: true })
  featured: ServerVideoDto | null;

  @ApiProperty({ type: [ServerVideoDto] })
  replays: ServerVideoDto[];

  @ApiProperty({ type: [ServerVideoDto] })
  guides: ServerVideoDto[];

  @ApiProperty({ type: [ServerVideoDto] })
  creators: ServerVideoDto[];

  @ApiProperty({ type: String, format: 'date-time' })
  fetchedAt: string;
}

export class ServerCreatorDto {
  @ApiProperty()
  twitchUserId: string;

  @ApiProperty()
  login: string;

  @ApiProperty()
  displayName: string;

  @ApiProperty()
  profileImageUrl: string;

  @ApiProperty({ enum: ['linked', 'curated'] })
  source: 'linked' | 'curated';

  @ApiPropertyOptional({ type: PlayerRefDto, nullable: true })
  player: PlayerRefDto | null;
}

export class WallStreamDto extends ServerCreatorDto {
  @ApiProperty()
  title: string;

  @ApiProperty()
  gameId: string;

  @ApiProperty()
  gameName: string;

  @ApiProperty()
  viewerCount: number;

  @ApiProperty({ type: String, format: 'date-time' })
  startedAt: string;

  @ApiProperty()
  thumbnailUrl: string;

  @ApiProperty()
  language: string;
}

export class ScheduledStreamDto {
  @ApiProperty()
  twitchUserId: string;

  @ApiProperty()
  login: string;

  @ApiProperty()
  displayName: string;

  @ApiProperty()
  title: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  categoryName: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  startTime: string;
}

export class WallDto {
  @ApiProperty({
    type: [WallStreamDto],
    description: 'Live streams, most viewers first',
  })
  live: WallStreamDto[];

  @ApiPropertyOptional({ type: ScheduledStreamDto, nullable: true })
  next: ScheduledStreamDto | null;

  @ApiProperty({ type: String, format: 'date-time' })
  fetchedAt: string;
}
