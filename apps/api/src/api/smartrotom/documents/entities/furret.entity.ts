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

  @ApiProperty({
    example: 'Liga Rotom: inscripciones abiertas',
    description: "The issue's breve title (server notice)",
    nullable: true,
    type: String,
  })
  briefTitle: string | null;

  @ApiProperty({
    example: 'Sáb 20:00',
    description: "The issue's breve «when» label",
    nullable: true,
    type: String,
  })
  briefWhen: string | null;
}

export class FurretServerFeedItem {
  @ApiProperty({
    example: 'torneo-12',
    description: 'Stable id, prefixed by source',
  })
  id: string;

  @ApiProperty({
    enum: ['redaccion', 'torneos', 'gobierno'],
    example: 'torneos',
    description: 'Which module the item comes from',
  })
  source: 'redaccion' | 'torneos' | 'gobierno';

  @ApiProperty({ example: 'Copa Furret' })
  title: string;

  @ApiProperty({
    example: '/torneos/copa-furret',
    description: 'Site path to open; null when the item has no page',
    nullable: true,
    type: String,
  })
  url: string | null;

  @ApiProperty({
    example: true,
    description: 'Time-bound item the ticker may carry',
  })
  ticker: boolean;
  @ApiProperty({
    example: true,
    description: 'Running right now (tournament or event in progress)',
  })
  live: boolean;

  @ApiProperty({
    example: '2026-12-20T18:00:00.000Z',
    description: 'ISO start date; null for the breve or when unknown',
    nullable: true,
    type: String,
  })
  at: string | null;

  @ApiProperty({
    example: 'Sáb 20:00',
    description: 'Staff-written text of the Redacción breve; null otherwise',
    nullable: true,
    type: String,
  })
  note: string | null;
}
