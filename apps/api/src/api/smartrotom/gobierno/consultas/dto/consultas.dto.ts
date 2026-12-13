import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';

export const CONSULTA_OPTIONS = 3;

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateConsultaDto extends BaseDto {
  @ApiProperty({ example: '¿Abrimos un segundo mercado en Ciudad Verde?' })
  @Transform(trim)
  @IsString()
  @MinLength(10)
  @MaxLength(200)
  question: string;

  @ApiProperty({ description: 'Why it is being asked (20-2000 characters)' })
  @Transform(trim)
  @IsString()
  @MinLength(20)
  @MaxLength(2000)
  context: string;

  @ApiProperty({
    type: [String],
    example: ['Sí', 'No', 'Solo en fines de semana'],
    description: 'Exactly three distinct options (case-insensitive), 1-80 each',
  })
  @IsArray()
  @ArrayMinSize(CONSULTA_OPTIONS)
  @ArrayMaxSize(CONSULTA_OPTIONS)
  @Transform(({ value }) =>
    Array.isArray(value)
      ? value.map((v) => (typeof v === 'string' ? v.trim() : v))
      : value,
  )
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(80, { each: true })
  options: string[];

  @ApiProperty({ description: 'Close time; must be in the future' })
  @IsDateString()
  expiresAt: string;
}

export class VoteConsultaDto extends BaseDto {
  @ApiProperty({
    example: 0,
    minimum: 0,
    maximum: CONSULTA_OPTIONS - 1,
    description: 'Index of the chosen option',
  })
  @IsInt()
  @Min(0)
  @Max(CONSULTA_OPTIONS - 1)
  choice: number;
}
