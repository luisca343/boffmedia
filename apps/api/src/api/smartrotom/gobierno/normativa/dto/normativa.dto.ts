import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { BaseDto } from '@api/_utils/dto/base.dto';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

// «2.4», «11»: the key an officer cites on a fine.
export const ARTICLE_NUMBER_RE = /^\d+(\.\d+)?$/;

export class CreateArticuloDto extends BaseDto {
  @ApiProperty({ example: 4, description: 'Title the article belongs to' })
  @IsInt()
  @Min(1)
  titleNumber: number;

  @ApiPropertyOptional({
    example: 'De las multas',
    description:
      'Required when the title is new; when it already exists it must match the stored name',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(4)
  @MaxLength(120)
  titleName?: string;

  @ApiProperty({ example: '4.1', description: 'Unique article number' })
  @Transform(trim)
  @IsString()
  @Matches(ARTICLE_NUMBER_RE)
  @MaxLength(8)
  number: string;

  @ApiProperty({ example: 'Plazo de pago' })
  @Transform(trim)
  @IsString()
  @MinLength(4)
  @MaxLength(120)
  name: string;

  @ApiProperty({ example: 'Toda multa se paga en un plazo de siete días.' })
  @Transform(trim)
  @IsString()
  @MinLength(20)
  @MaxLength(1000)
  text: string;

  @ApiPropertyOptional({ example: '500 ₽', nullable: true })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(64)
  sanction?: string | null;
}

// The number and the title are fixed once published: fines already cite the number.
export class UpdateArticuloDto extends BaseDto {
  @ApiPropertyOptional({ example: 'Plazo de pago' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(4)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(20)
  @MaxLength(1000)
  text?: string;

  @ApiPropertyOptional({
    example: '500 ₽',
    nullable: true,
    description: 'null or empty clears the sanction',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(64)
  sanction?: string | null;
}
