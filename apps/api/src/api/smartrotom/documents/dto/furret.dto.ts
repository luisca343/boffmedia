import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDate,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';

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
