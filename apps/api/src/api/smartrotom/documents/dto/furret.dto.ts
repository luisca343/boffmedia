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
