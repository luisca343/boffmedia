import { ApiProperty } from '@nestjs/swagger';

export class FurretIssue {
  @ApiProperty({ example: 5, description: 'Issue number' })
  issue: number;

  @ApiProperty({
    example: true,
    description: 'Whether the issue has a poll (question + 2 options or more)',
  })
  hasPoll: boolean;

  @ApiProperty({
    example: '¿Qué torneo quieres la semana que viene?',
    description: 'Poll question',
    nullable: true,
    type: String,
  })
  question: string | null;

  @ApiProperty({
    example: ['VGC', 'Singles'],
    description: 'Poll options, in vote-index order',
    type: [String],
  })
  options: string[];

  @ApiProperty({ example: true, description: 'Staff open/closed toggle' })
  open: boolean;

  @ApiProperty({
    example: '2026-12-10T22:59:59.000Z',
    description: 'When voting closes',
    nullable: true,
    type: String,
    format: 'date-time',
  })
  closesAt: Date | null;

  @ApiProperty({
    example: false,
    description:
      'Effective state: poll exists and is toggled off or past its close time',
  })
  closed: boolean;

  @ApiProperty({
    example: false,
    description: 'At least one vote exists: question and options cannot change',
  })
  locked: boolean;

  @ApiProperty({
    example: [3, 1],
    description: 'Votes per option, same order as options (never voter ids)',
    type: [Number],
  })
  counts: number[];

  @ApiProperty({ example: 4, description: 'Total votes' })
  total: number;

  @ApiProperty({
    example: 0,
    description:
      "The caller's chosen option index, null when none or anonymous",
    nullable: true,
    type: Number,
  })
  myVote: number | null;
}
