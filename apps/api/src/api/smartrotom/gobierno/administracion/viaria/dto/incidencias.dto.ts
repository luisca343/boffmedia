import {
  ApiProperty,
  ApiPropertyOptional,
  PartialType,
  PickType,
} from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
} from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';
import {
  GOB_INCIDENCIA_ANOMALIES,
  GOB_INCIDENCIA_PRIORITIES,
  GOB_INCIDENCIA_STATES,
  GOB_OBRA_CLOSURE_DIRECTIONS,
  GOB_OBRA_ORIGINS,
  GOB_OBRA_STATES,
} from '@/_db/schema/SmartRotomGobierno';

// ==================== INCIDENCIAS ====================

export class CreateIncidenciaDto extends BaseDto {
  @ApiProperty({ example: 'Bache en el carril derecho', maxLength: 120 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title: string;

  @ApiPropertyOptional({ enum: GOB_INCIDENCIA_PRIORITIES, default: 'normal' })
  @IsOptional()
  @IsIn(GOB_INCIDENCIA_PRIORITIES as unknown as string[])
  priority?: (typeof GOB_INCIDENCIA_PRIORITIES)[number];

  @ApiProperty({ example: 'seg-0042', maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  segmentKey: string;

  @ApiPropertyOptional({ example: 3, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  assetId?: number | null;

  @ApiPropertyOptional({
    enum: GOB_INCIDENCIA_ANOMALIES,
    nullable: true,
    description:
      'Anomaly of the asset. Requires assetId. One open report per asset anomaly.',
  })
  @IsOptional()
  @IsIn(GOB_INCIDENCIA_ANOMALIES as unknown as string[])
  anomaly?: (typeof GOB_INCIDENCIA_ANOMALIES)[number] | null;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  description: string;

  @ApiPropertyOptional({ maxLength: 500, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  evidenceText?: string | null;

  @ApiPropertyOptional({ maxLength: 512, nullable: true })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(512)
  evidenceUrl?: string | null;

  @ApiPropertyOptional({
    default: false,
    description: 'Physical cut confirmed by an inspector. Recorded only.',
  })
  @IsOptional()
  @IsBoolean()
  cutConfirmed?: boolean;
}

// Segment, asset and anomaly are fixed at creation: changing them would move the report's dedupe key.
export class UpdateIncidenciaDto extends PartialType(
  PickType(CreateIncidenciaDto, [
    'title',
    'priority',
    'description',
    'evidenceText',
    'evidenceUrl',
    'cutConfirmed',
  ] as const),
) {
  @ApiProperty({
    example: '2026-12-17T10:00:00.000Z',
    description: 'Revision read by the client (updatedAt of the row)',
  })
  @IsDateString()
  expectedRevision: string;
}

export const INCIDENCIA_ACTIONS = ['revisar', 'resolver', 'reabrir'] as const;

export class TransitionIncidenciaDto extends BaseDto {
  @ApiProperty({ enum: INCIDENCIA_ACTIONS })
  @IsIn(INCIDENCIA_ACTIONS as unknown as string[])
  action: (typeof INCIDENCIA_ACTIONS)[number];

  @ApiProperty({
    example: '2026-12-17T10:00:00.000Z',
    description: 'Revision read by the client (updatedAt of the row)',
  })
  @IsDateString()
  expectedRevision: string;
}

export class ListIncidenciasQueryDto {
  @ApiPropertyOptional({ enum: GOB_INCIDENCIA_STATES })
  @IsOptional()
  @IsIn(GOB_INCIDENCIA_STATES as unknown as string[])
  state?: (typeof GOB_INCIDENCIA_STATES)[number];

  @ApiPropertyOptional({ example: 'seg-0042' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  segmentKey?: string;
}

// ==================== OBRAS ====================

export class CreateObraDto extends BaseDto {
  @ApiProperty({ example: 'Sustitución de firme', maxLength: 120 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  action: string;

  @ApiProperty({ example: 'seg-0042', maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  segmentKey: string;

  @ApiProperty({ enum: GOB_OBRA_ORIGINS })
  @IsIn(GOB_OBRA_ORIGINS as unknown as string[])
  origin: (typeof GOB_OBRA_ORIGINS)[number];

  @ApiPropertyOptional({
    example: 4,
    nullable: true,
    description: 'Incident this work resolves. Required when origin is issue.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  incidentId?: number | null;

  @ApiProperty({ example: '2027-01-10T00:00:00.000Z' })
  @IsDateString()
  plannedStart: string;

  @ApiProperty({ example: '2027-01-12T00:00:00.000Z' })
  @IsDateString()
  plannedEnd: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  closesRoad?: boolean;

  @ApiPropertyOptional({
    enum: GOB_OBRA_CLOSURE_DIRECTIONS,
    nullable: true,
    description:
      'Direction of the temporary closure. Required when closesRoad is true.',
  })
  @IsOptional()
  @IsIn(GOB_OBRA_CLOSURE_DIRECTIONS as unknown as string[])
  closureDirection?: (typeof GOB_OBRA_CLOSURE_DIRECTIONS)[number] | null;
}

export const OBRA_ACTIONS = [
  'iniciar',
  'pausar',
  'reanudar',
  'finalizar',
  'cancelar',
] as const;

export class TransitionObraDto extends BaseDto {
  @ApiProperty({ enum: OBRA_ACTIONS })
  @IsIn(OBRA_ACTIONS as unknown as string[])
  action: (typeof OBRA_ACTIONS)[number];

  @ApiProperty({
    example: '2026-12-17T10:00:00.000Z',
    description: 'Revision read by the client (updatedAt of the row)',
  })
  @IsDateString()
  expectedRevision: string;

  @ApiPropertyOptional({
    maxLength: 500,
    description: 'Required for cancelar.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class ListObrasQueryDto {
  @ApiPropertyOptional({ enum: GOB_OBRA_STATES })
  @IsOptional()
  @IsIn(GOB_OBRA_STATES as unknown as string[])
  state?: (typeof GOB_OBRA_STATES)[number];

  @ApiPropertyOptional({ example: 'seg-0042' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  segmentKey?: string;
}
