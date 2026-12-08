import { ApiProperty } from '@nestjs/swagger';
import {
  SUBMISSION_KINDS,
  SUBMISSION_STATUSES,
  SubmissionKind,
  SubmissionStatus,
} from '@/_db/schema/SmartRotomDocuments';

// What readers see of a winner, finalist or published letter.
export class FurretPublicSubmission {
  @ApiProperty({ example: 12 })
  id: number;

  @ApiProperty({
    example: 'Steve',
    description: 'Minecraft username of the sender',
    nullable: true,
    type: String,
  })
  by: string | null;

  @ApiProperty({
    example: '/uploads/furret/12.jpg',
    description: 'Photo path (photos only)',
    nullable: true,
    type: String,
  })
  imageUrl: string | null;

  @ApiProperty({
    example: 'El faro al amanecer',
    description: 'Photo caption or letter text',
    nullable: true,
    type: String,
  })
  text: string | null;

  @ApiProperty({
    example: 'Gracias por escribir.',
    description: "Furret's reply (letters only)",
    nullable: true,
    type: String,
  })
  reply: string | null;
}

// Staff view of one submission (Buzón).
export class FurretSubmission {
  @ApiProperty({ example: 12 })
  id: number;

  @ApiProperty({ example: 5, description: 'Issue number' })
  issue: number;

  @ApiProperty({ enum: SUBMISSION_KINDS, example: 'foto' })
  kind: SubmissionKind;

  @ApiProperty({
    example: 'Steve',
    nullable: true,
    type: String,
    description: 'Minecraft username of the sender',
  })
  username: string | null;

  @ApiProperty({
    example: '/uploads/furret/12.jpg',
    nullable: true,
    type: String,
  })
  imageUrl: string | null;

  @ApiProperty({ example: 'El faro al amanecer', nullable: true, type: String })
  text: string | null;

  @ApiProperty({
    example: 'Gracias por escribir.',
    nullable: true,
    type: String,
  })
  reply: string | null;

  @ApiProperty({ enum: SUBMISSION_STATUSES, example: 'pending' })
  status: SubmissionStatus;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}

export class FurretPoster {
  @ApiProperty({
    example: '/uploads/furret/poster-5.jpg',
    description: 'Image path under /uploads or an https URL',
  })
  imageUrl: string;

  @ApiProperty({
    example: 'Cartel del torneo',
    description: 'Caption (max 120)',
    nullable: true,
    type: String,
  })
  caption: string | null;
}

export class FurretQuizQuestion {
  @ApiProperty({ example: '¿Qué prefieres?' })
  text: string;

  @ApiProperty({ type: [String], example: ['Mar', 'Monte', 'Ciudad'] })
  options: string[];
}

export class FurretQuizResult {
  @ApiProperty({ enum: ['a', 'b', 'c'], example: 'a' })
  letter: 'a' | 'b' | 'c';

  @ApiProperty({ example: 'Eres Lapras' })
  title: string;

  @ApiProperty({ example: 'Tranquilo y navegante.' })
  text: string;
}

export class FurretQuiz {
  @ApiProperty({ example: '¿Qué Pokémon eres?' })
  title: string;

  @ApiProperty({ type: [FurretQuizQuestion], description: 'Exactly 3' })
  questions: FurretQuizQuestion[];

  @ApiProperty({
    type: [FurretQuizResult],
    description: 'Exactly 3, letters a, b and c once each',
  })
  results: FurretQuizResult[];
}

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

  @ApiProperty({
    description: "The issue's central poster, null when staff set none",
    nullable: true,
    type: () => FurretPoster,
  })
  poster: FurretPoster | null;

  @ApiProperty({
    description: "The issue's quiz, null when staff set none",
    nullable: true,
    type: () => FurretQuiz,
  })
  quiz: FurretQuiz | null;

  @ApiProperty({
    description:
      "The issue's winning reader photo, null when staff picked none",
    nullable: true,
    type: () => FurretPublicSubmission,
  })
  winnerPhoto: FurretPublicSubmission | null;

  @ApiProperty({
    description: 'Finalist reader photos (max 2)',
    type: [FurretPublicSubmission],
  })
  finalistPhotos: FurretPublicSubmission[];

  @ApiProperty({
    description: "Published letters with Furret's reply (max 2)",
    type: [FurretPublicSubmission],
  })
  letters: FurretPublicSubmission[];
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

// Staff view of a reader comment on an article (hidden ones included).
export class FurretComment {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 1, description: 'News ID the comment belongs to' })
  newsId: number;

  @ApiProperty({ example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4' })
  uuid: string;

  @ApiProperty({ example: 'Furretgamer99', description: 'Author username' })
  username: string;

  @ApiProperty({ example: 'Great read!' })
  body: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ example: false, description: 'Hidden from readers' })
  hidden: boolean;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'When staff hid it; null when visible',
  })
  hiddenAt: Date | null;
}
