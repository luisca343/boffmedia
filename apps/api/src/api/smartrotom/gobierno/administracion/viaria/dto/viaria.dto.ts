import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';
import {
  GOB_ACTIVO_DIRECTIONS,
  GOB_ACTIVO_STATES,
  GOB_ACTIVO_TYPES,
  GOB_VIA_CATEGORIES,
  GOB_VIA_OWNERSHIPS,
} from '@/_db/schema/SmartRotomGobierno';

// Every write carries the revision (`updatedAt`) the client read. A mismatch is a 409.
export class RevisionBodyDto extends BaseDto {
  @ApiProperty({
    example: '2026-12-17T10:00:00.000Z',
    description: 'Revision read by the client (updatedAt of the row)',
  })
  @IsDateString()
  expectedRevision: string;
}

// ==================== VÍAS ====================

export class CreateViaDto extends BaseDto {
  @ApiProperty({ example: 'A-1', maxLength: 10 })
  @IsString()
  @Matches(/^[A-Za-z0-9-]{1,10}$/, {
    message: 'code: 1-10 letters, digits or hyphen',
  })
  code: string;

  @ApiProperty({ example: 'Autovía Norte', maxLength: 32 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  name: string;

  @ApiProperty({ enum: GOB_VIA_CATEGORIES })
  @IsIn(GOB_VIA_CATEGORIES as unknown as string[])
  category: (typeof GOB_VIA_CATEGORIES)[number];

  @ApiProperty({ enum: GOB_VIA_OWNERSHIPS })
  @IsIn(GOB_VIA_OWNERSHIPS as unknown as string[])
  ownership: (typeof GOB_VIA_OWNERSHIPS)[number];

  @ApiPropertyOptional({
    example: 90,
    nullable: true,
    description: 'Requested speed in km/h, 5-130. Informative only.',
  })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(130)
  requestedSpeed?: number | null;
}

export class UpdateViaDto extends PartialType(CreateViaDto) {
  @ApiProperty({
    example: '2026-12-17T10:00:00.000Z',
    description: 'Revision read by the client (updatedAt of the row)',
  })
  @IsDateString()
  expectedRevision: string;
}

export class ListViasQueryDto {
  @ApiPropertyOptional({ enum: GOB_VIA_CATEGORIES })
  @IsOptional()
  @IsIn(GOB_VIA_CATEGORIES as unknown as string[])
  category?: (typeof GOB_VIA_CATEGORIES)[number];
}

// ==================== ACTIVOS ====================

export class CreateActivoDto extends BaseDto {
  @ApiProperty({ enum: GOB_ACTIVO_TYPES })
  @IsIn(GOB_ACTIVO_TYPES as unknown as string[])
  type: (typeof GOB_ACTIVO_TYPES)[number];

  @ApiProperty({ example: 'seg-0042', maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  segmentKey: string;

  @ApiProperty({ example: 40, minimum: 0, maximum: 100 })
  @IsInt()
  @Min(0)
  @Max(100)
  positionPercent: number;

  @ApiProperty({ enum: GOB_ACTIVO_DIRECTIONS })
  @IsIn(GOB_ACTIVO_DIRECTIONS as unknown as string[])
  direction: (typeof GOB_ACTIVO_DIRECTIONS)[number];

  @ApiPropertyOptional({
    enum: GOB_ACTIVO_STATES,
    default: 'operativo',
  })
  @IsOptional()
  @IsIn(GOB_ACTIVO_STATES as unknown as string[])
  state?: (typeof GOB_ACTIVO_STATES)[number];

  @ApiPropertyOptional({ example: 12, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  signId?: number | null;
}

export class UpdateActivoDto extends PartialType(CreateActivoDto) {
  @ApiProperty({
    example: '2026-12-17T10:00:00.000Z',
    description: 'Revision read by the client (updatedAt of the row)',
  })
  @IsDateString()
  expectedRevision: string;
}

export class ListActivosQueryDto {
  @ApiPropertyOptional({ example: 'seg-0042' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  segmentKey?: string;
}
