import { ApiProperty } from '@nestjs/swagger';

export class RankedVideoDto {
  @ApiProperty({ example: 'dQw4w9WgXcQ' })
  videoId: string;
}

/** Order only: viewer counts are never sent (OA-3). */
export class WeeklyRankingDto {
  @ApiProperty({
    type: [RankedVideoDto],
    description:
      'Most watched first. Empty below the privacy threshold: render no rail',
  })
  items: RankedVideoDto[];

  @ApiProperty({ example: 7 })
  windowDays: number;
}
