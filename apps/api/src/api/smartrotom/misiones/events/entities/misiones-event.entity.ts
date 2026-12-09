import { ApiProperty } from '@nestjs/swagger';

export class MisionesEventEntity {
  @ApiProperty({ description: 'Event id', example: 1 })
  id: number;

  @ApiProperty({ description: 'Event name', example: 'Cosecha de otoño' })
  title: string;

  @ApiProperty({ description: 'What the event is about (may be empty)' })
  description: string;

  @ApiProperty({ type: String, format: 'date-time' })
  opensAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  closesAt: Date;

  @ApiProperty({ description: 'Closed early by staff' })
  closed: boolean;

  @ApiProperty({
    description: 'Quests marked while the event is open',
    type: [Number],
  })
  questIds: number[];

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}
