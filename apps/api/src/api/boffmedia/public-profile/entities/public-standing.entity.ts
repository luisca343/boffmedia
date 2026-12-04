import { ApiProperty } from '@nestjs/swagger';

export class PublicStandingEntity {
  @ApiProperty({
    type: Number,
    nullable: true,
    example: 12,
    description:
      'Global leaderboard position (1-based), or null when the user has not earned anything yet and is not on the board.',
  })
  rank: number | null;

  @ApiProperty({
    example: 340,
    description: 'Players on the global board (the denominator of `rank`).',
  })
  totalRanked: number;

  @ApiProperty({ example: 350 })
  totalPoints: number;

  @ApiProperty({ example: 250 })
  achievementPoints: number;

  @ApiProperty({ example: 100 })
  medalPoints: number;

  @ApiProperty({ example: 5 })
  achievementCount: number;

  @ApiProperty({ example: 2 })
  medalCount: number;
}
