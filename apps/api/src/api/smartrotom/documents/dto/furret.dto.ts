import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDate,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  ValidateNested,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';
import {
  SUBMISSION_KINDS,
  SUBMISSION_STATUSES,
  SubmissionKind,
  SubmissionStatus,
} from '@/_db/schema/SmartRotomDocuments';

// An /uploads path or an https URL; nothing else (no javascript:, no http:).
export const POSTER_URL_PATTERN = /^(\/uploads\/|https:\/\/)[^\s]+$/;

export class FurretPosterDto {
  @ApiProperty({
    description: 'Image: an /uploads/... path or an https URL (max 255).',
    example: '/uploads/furret/poster-5.jpg',
  })
  @IsString()
  @MaxLength(255)
  @Matches(POSTER_URL_PATTERN, {
    message: 'imageUrl must be an /uploads path or an https URL',
  })
  imageUrl: string;

  @ApiProperty({
    description: 'Caption (max 120). null or empty = none.',
    example: 'Cartel del torneo',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  caption?: string | null;
}

export class FurretQuizQuestionDto {
  @ApiProperty({
    description: 'Question text (max 120).',
    example: '¿Qué prefieres?',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  text: string;

  @ApiProperty({
    description: 'Exactly 3 options (a, b, c in order), each max 60.',
    type: [String],
    example: ['Mar', 'Monte', 'Ciudad'],
  })
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(3)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(60, { each: true })
  options: string[];
}

export class FurretQuizResultDto {
  @ApiProperty({ enum: ['a', 'b', 'c'], example: 'a' })
  @IsIn(['a', 'b', 'c'])
  letter: 'a' | 'b' | 'c';

  @ApiProperty({
    description: 'Result title (max 60).',
    example: 'Eres Lapras',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  title: string;

  @ApiProperty({
    description: 'Result text (max 200).',
    example: 'Tranquilo y navegante.',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  text: string;
}

export class FurretQuizDto {
  @ApiProperty({
    description: 'Quiz title (max 80).',
    example: '¿Qué Pokémon eres?',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  title: string;

  @ApiProperty({ type: [FurretQuizQuestionDto], description: 'Exactly 3.' })
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(3)
  @ValidateNested({ each: true })
  @Type(() => FurretQuizQuestionDto)
  questions: FurretQuizQuestionDto[];

  @ApiProperty({
    type: [FurretQuizResultDto],
    description: 'Exactly 3, letters a, b and c once each.',
  })
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(3)
  @ValidateNested({ each: true })
  @Type(() => FurretQuizResultDto)
  results: FurretQuizResultDto[];
}

// Every field is optional: the editor sends the whole form, but «Abrir/Cerrar»
// and «Cierra» stay editable alone once votes lock the text. null clears.
export class UpdateFurretIssueDto extends BaseDto {
  @ApiProperty({
    description: 'Poll question (max 160). null or empty clears it.',
    example: '¿Qué torneo quieres la semana que viene?',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  question?: string | null;

  @ApiProperty({
    description: 'Poll options, 2 to 4, each max 60. null clears them.',
    example: ['VGC', 'Singles', 'Doubles'],
    required: false,
    nullable: true,
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(4)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  options?: string[] | null;

  @ApiProperty({
    description: 'When voting closes (ISO date-time). null = no close time.',
    example: '2026-12-10T22:59:59.000Z',
    required: false,
    nullable: true,
    type: String,
    format: 'date-time',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  closesAt?: Date | null;

  @ApiProperty({
    description: 'Whether the poll is open for votes.',
    example: true,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  open?: boolean;

  @ApiProperty({
    description: 'Breve title (max 48). null or empty clears it.',
    example: 'Liga Rotom: inscripciones abiertas',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(48)
  briefTitle?: string | null;

  @ApiProperty({
    description: 'Breve «when» label (max 14). null or empty clears it.',
    example: 'Sáb 20:00',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(14)
  briefWhen?: string | null;

  @ApiProperty({
    description: 'Central poster. null clears it; omitted keeps it.',
    required: false,
    nullable: true,
    type: () => FurretPosterDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => FurretPosterDto)
  poster?: FurretPosterDto | null;

  @ApiProperty({
    description:
      'Quiz: 3 questions x 3 options + 3 results. null clears it; omitted keeps it.',
    required: false,
    nullable: true,
    type: () => FurretQuizDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => FurretQuizDto)
  quiz?: FurretQuizDto | null;
}

export class FurretVoteDto extends BaseDto {
  @ApiProperty({
    description: 'Zero-based index of the chosen option.',
    example: 0,
    minimum: 0,
    maximum: 3,
  })
  @IsInt()
  @Min(0)
  @Max(3)
  option: number;
}

// Multipart: the text fields arrive as strings next to the optional `image` file.
export class CreateFurretSubmissionDto extends BaseDto {
  @ApiProperty({
    description: 'foto needs an image; carta needs text.',
    enum: SUBMISSION_KINDS,
    example: 'foto',
  })
  @IsIn(SUBMISSION_KINDS)
  kind: SubmissionKind;

  @ApiProperty({
    description: 'Photo caption (max 120) or letter text (max 300).',
    example: 'El faro al amanecer',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  text?: string;
}

export class FurretSubmissionsQueryDto {
  @ApiProperty({
    description: 'Which kind of submission to list.',
    enum: SUBMISSION_KINDS,
    example: 'foto',
  })
  @IsIn(SUBMISSION_KINDS)
  kind: SubmissionKind;

  @ApiProperty({
    description: 'Issue number or `latest` (default).',
    example: '5',
    required: false,
  })
  @IsOptional()
  @Matches(/^(latest|\d+)$/)
  issue?: string;
}

// Both fields optional. Sending the status a submission already has returns it
// to pending (the toggle behind Ganadora / Finalista / Publicar / Descartar).
export class UpdateFurretSubmissionDto extends BaseDto {
  @ApiProperty({
    description:
      'New status. foto: pending, finalist, winner, dropped. carta: pending, published, dropped.',
    enum: SUBMISSION_STATUSES,
    required: false,
  })
  @IsOptional()
  @IsIn(SUBMISSION_STATUSES)
  status?: SubmissionStatus;

  @ApiProperty({
    description:
      "Furret's reply to a letter (max 160). null or empty clears it.",
    example: 'Gracias por escribir.',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  reply?: string | null;
}

// Ocultar (true) / Mostrar (false) a reader comment.
export class UpdateFurretCommentDto extends BaseDto {
  @ApiProperty({
    description: 'true hides the comment from readers; false shows it again.',
    example: true,
  })
  @IsBoolean()
  hidden: boolean;
}
