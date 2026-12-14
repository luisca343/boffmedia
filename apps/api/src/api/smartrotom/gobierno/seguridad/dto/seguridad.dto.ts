import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';
import { PagedQueryDto } from '../../_shared/dto/paged-query.dto';

export const SEVERITY_LEVELS = ['low', 'medium', 'high', 'critical'] as const;
export const BITACORA_TONES = ['ok', 'warn', 'danger', 'info'] as const;

// ==================== DENUNCIAS ====================

export class CreateDenunciaDto extends BaseDto {
  @ApiPropertyOptional({ example: 'pueblo_mizu' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  town?: string;

  @ApiPropertyOptional({ example: 4, type: Number })
  @IsOptional()
  @IsInt()
  plotNumber?: number;

  @ApiPropertyOptional({ example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4' })
  @IsOptional()
  @IsUUID()
  accusedUuid?: string;

  @ApiProperty({ example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4' })
  @IsUUID()
  reporterUuid: string;

  @ApiProperty({ example: 'ruido', description: 'Free-form category' })
  @IsString()
  @MaxLength(32)
  category: string;

  @ApiProperty({ example: 'Fuegos artificiales a las 3am junto a mi parcela' })
  @IsString()
  description: string;
}

export class UpdateDenunciaDto extends PartialType(
  OmitType(CreateDenunciaDto, ['reporterUuid'] as const),
) {
  @ApiPropertyOptional({
    enum: ['reviewing'],
    description:
      'An officer picking up a pending denuncia sets it to reviewing',
  })
  @IsOptional()
  @IsEnum(['reviewing'] as const)
  status?: 'reviewing';
}

export class ResolveDenunciaDto extends BaseDto {
  @ApiProperty({ enum: ['resolved', 'dismissed'] })
  @IsEnum(['resolved', 'dismissed'] as const)
  status: 'resolved' | 'dismissed';

  @ApiProperty({ example: 'Advertencia verbal emitida' })
  @IsString()
  resolution: string;

  @ApiPropertyOptional({
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    deprecated: true,
    description:
      'Deprecated: the officer is taken from the session; a value here must match it',
  })
  @IsOptional()
  @IsUUID()
  resolvedBy?: string;
}

export class ListDenunciasQueryDto extends PagedQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  town?: string;

  @ApiPropertyOptional({ description: 'Filter by accused player uuid' })
  @IsOptional()
  @IsUUID()
  accused?: string;

  @ApiPropertyOptional({ description: 'Filter by reporter uuid' })
  @IsOptional()
  @IsUUID()
  reporter?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateTo?: string;
}

// ==================== BUSCADOS ====================

export class CreateBuscadoDto extends BaseDto {
  @ApiProperty({ example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4' })
  @IsUUID()
  playerUuid: string;

  @ApiProperty({ enum: SEVERITY_LEVELS })
  @IsEnum(SEVERITY_LEVELS)
  severity: (typeof SEVERITY_LEVELS)[number];

  @ApiPropertyOptional({ example: 500, default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  bounty?: number = 0;

  @ApiProperty({ example: 'Robo de mercancía en tienda del pueblo' })
  @IsString()
  @MaxLength(255)
  offense: string;

  @ApiPropertyOptional({
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    deprecated: true,
    description:
      'Deprecated: the officer is taken from the session; a value here must match it',
  })
  @IsOptional()
  @IsUUID()
  reportedBy?: string;

  @ApiPropertyOptional({ example: 'pueblo_mizu, cerca del puerto' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  lastSeen?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateBuscadoDto extends PartialType(
  OmitType(CreateBuscadoDto, ['playerUuid', 'reportedBy'] as const),
) {
  @ApiPropertyOptional({
    enum: ['withdrawn'],
    description:
      'Withdraw the order: it leaves the posters and no bounty is paid. Needs Inspector and a reason',
  })
  @IsOptional()
  @IsEnum(['withdrawn'] as const)
  status?: 'withdrawn';

  @ApiPropertyOptional({
    example: 'Orden emitida por error',
    description: 'Why the order is withdrawn (6 to 255 characters)',
  })
  @IsOptional()
  @IsString()
  @MinLength(6)
  @MaxLength(255)
  reason?: string;
}

export const BOUNTY_PAYEES = ['aviso', 'oficial', 'nadie'] as const;
export type BountyPayee = (typeof BOUNTY_PAYEES)[number];

export class CaptureBuscadoDto extends BaseDto {
  @ApiPropertyOptional({
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    deprecated: true,
    description:
      'Deprecated: the officer is taken from the session; a value here must match it',
  })
  @IsOptional()
  @IsUUID()
  capturedBy?: string;

  @ApiPropertyOptional({
    enum: BOUNTY_PAYEES,
    description:
      "Who gets the bounty: the citizen behind an aviso, the capturing officer, or nobody. Omitted: the earliest confirmed aviso's sender, else the officer",
  })
  @IsOptional()
  @IsEnum(BOUNTY_PAYEES)
  payee?: BountyPayee;

  @ApiPropertyOptional({
    description:
      "The aviso whose sender is paid; required when payee is 'aviso'",
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  avisoId?: number;
}

export class ListBuscadosQueryDto extends PagedQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ enum: SEVERITY_LEVELS })
  @IsOptional()
  @IsString()
  severity?: string;

  @ApiPropertyOptional({ description: 'Filter by wanted player uuid' })
  @IsOptional()
  @IsUUID()
  player?: string;
}

// ==================== PATRULLAS ====================

export class CreatePatrullaDto extends BaseDto {
  @ApiProperty({ example: 'Ronda nocturna — Mizu' })
  @IsString()
  @MaxLength(64)
  label: string;

  @ApiProperty({ example: '22:00' })
  @IsString()
  @MaxLength(8)
  fromTime: string;

  @ApiProperty({ example: '06:00' })
  @IsString()
  @MaxLength(8)
  toTime: string;

  @ApiPropertyOptional({ example: 'pueblo_mizu' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  zone?: string;

  @ApiPropertyOptional({ enum: ['active', 'rest'], default: 'rest' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  status?: string = 'rest';

  @ApiPropertyOptional({
    type: [String],
    description: 'UUIDs of the officers assigned',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  officers?: string[];

  @ApiPropertyOptional({
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    deprecated: true,
    description:
      'Deprecated: the officer is taken from the session; a value here must match it',
  })
  @IsOptional()
  @IsUUID()
  actorUuid?: string;
}

export class UpdatePatrullaDto extends PartialType(CreatePatrullaDto) {}

export class ListPatrullasQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;
}

// ==================== BITACORA ====================

export class CreateBitacoraDto extends BaseDto {
  @ApiPropertyOptional({ example: 3, type: Number })
  @IsOptional()
  @IsInt()
  patrullaId?: number;

  @ApiPropertyOptional({
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    deprecated: true,
    description:
      'Deprecated: the officer is taken from the session; a value here must match it',
  })
  @IsOptional()
  @IsUUID()
  uuid?: string;

  @ApiProperty({
    example: 'Ronda completada sin incidencias',
    minLength: 1,
    maxLength: 500,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  text: string;

  @ApiPropertyOptional({ enum: BITACORA_TONES, default: 'info' })
  @IsOptional()
  @IsEnum(BITACORA_TONES)
  tone?: (typeof BITACORA_TONES)[number] = 'info';
}

// Duty is a plain on/off toggle with the time it started; no shifts, planning or handover.
export class SetServicioDto extends BaseDto {
  @ApiProperty({ description: 'true = enter duty, false = leave duty' })
  @IsBoolean()
  on: boolean;
}

export class ListBitacoraQueryDto {
  @ApiPropertyOptional({ type: Number })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  patrullaId?: number;

  @ApiPropertyOptional({ enum: BITACORA_TONES })
  @IsOptional()
  @IsString()
  tone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateTo?: string;
}

// ==================== AVISOS ====================

export class CreateAvisoDto extends BaseDto {
  @ApiProperty({ example: 'Puerto de Mizu, junto a la lonja', minLength: 4 })
  @IsString()
  @MinLength(4)
  @MaxLength(128)
  place: string;

  @ApiProperty({ example: 'Lo vi entrar en la lonja hacia las 22:00.' })
  @IsString()
  @MinLength(10)
  @MaxLength(1000)
  text: string;
}

export const AVISO_ACTIONS = ['confirm', 'discard'] as const;

export class ResolveAvisoDto extends BaseDto {
  @ApiProperty({ enum: AVISO_ACTIONS })
  @IsEnum(AVISO_ACTIONS)
  action: (typeof AVISO_ACTIONS)[number];

  @ApiPropertyOptional({ example: 'No coincide con la descripción' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;
}

export class ListAvisosQueryDto extends PagedQueryDto {
  @ApiPropertyOptional({ enum: ['pending', 'confirmed', 'discarded'] })
  @IsOptional()
  @IsEnum(['pending', 'confirmed', 'discarded'] as const)
  status?: 'pending' | 'confirmed' | 'discarded';

  @ApiPropertyOptional({ description: 'Only the avisos of one wanted order' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  buscadoId?: number;
}
