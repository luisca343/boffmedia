import { ApiProperty } from '@nestjs/swagger';

export class PublicTournamentParticipation {
  @ApiProperty({ example: 'copa-vgc-2026' })
  slug: string;

  @ApiProperty({ example: 'Copa VGC 2026' })
  name: string;

  @ApiProperty({
    enum: ['registration', 'live', 'completed', 'cancelled'],
    description: 'Tournament status. Drafts are never listed.',
  })
  status: string;

  @ApiProperty({ type: Number, nullable: true })
  gameId: number | null;

  @ApiProperty({ type: String, nullable: true, example: 'Pokémon' })
  gameTitle: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  startDate: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  endDate: string | null;

  @ApiProperty({
    enum: ['active', 'eliminated', 'disqualified'],
    description: "The user's own entrant status inside this tournament.",
  })
  entrantStatus: string;

  @ApiProperty({
    description:
      'True when the user won the tournament. Final placements other than 1st are not stored per entrant, so there is no finer rank.',
  })
  isChampion: boolean;
}

export class PublicEventParticipation {
  @ApiProperty({ example: 7 })
  id: number;

  @ApiProperty({ example: 'Pixelmon Wingull 2' })
  name: string;

  @ApiProperty({ enum: ['upcoming', 'active', 'completed'] })
  status: string;

  @ApiProperty({ example: '/icons/event.png' })
  icon: string;

  @ApiProperty({ type: Number, nullable: true })
  gameId: number | null;

  @ApiProperty({ type: String, nullable: true })
  gameName: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  startDate: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  endDate: string | null;

  @ApiProperty({
    description:
      "Points the user earned from this event's achievements and medals.",
  })
  points: number;
}

export class PublicParticipationEntity {
  @ApiProperty({ type: [PublicTournamentParticipation] })
  tournaments: PublicTournamentParticipation[];

  @ApiProperty({ type: [PublicEventParticipation] })
  events: PublicEventParticipation[];
}
