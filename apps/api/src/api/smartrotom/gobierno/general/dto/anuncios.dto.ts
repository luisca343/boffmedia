import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';
import { PagedQueryDto } from '../../_shared/dto/paged-query.dto';

export const ANUNCIO_KINDS = ['anuncio', 'alerta', 'evento'] as const;
export type AnuncioKind = (typeof ANUNCIO_KINDS)[number];

export class CreateAnuncioDto extends BaseDto {
  @ApiPropertyOptional({
    enum: ANUNCIO_KINDS,
    example: 'anuncio',
    default: 'anuncio',
  })
  @IsOptional()
  @IsIn(ANUNCIO_KINDS)
  kind?: AnuncioKind = 'anuncio';

  @ApiProperty({ example: 'Nuevo horario de la Torre de Combate' })
  @IsString()
  @MinLength(6)
  @MaxLength(255)
  title: string;

  @ApiProperty({
    example: 'A partir del lunes, la Torre abrirá de 18:00 a 00:00.',
  })
  @IsString()
  @MinLength(10)
  body: string;

  @ApiPropertyOptional({ example: 'pueblo_mizu' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  town?: string;

  @ApiPropertyOptional({
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    deprecated: true,
    description:
      'Deprecated: the officer is taken from the session; a value here must match it',
  })
  @IsOptional()
  @IsUUID()
  authorUuid?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  pinned?: boolean = false;

  @ApiPropertyOptional({ example: 'public', default: 'public' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  audience?: string = 'public';
}

export class UpdateAnuncioDto extends PartialType(
  OmitType(CreateAnuncioDto, ['authorUuid'] as const),
) {}

export class ListAnunciosQueryDto extends PagedQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  kind?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  town?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  audience?: string;

  @ApiPropertyOptional({ description: 'Filter by pinned/unpinned' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  pinned?: boolean;
}
