import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';
import { PagedQueryDto } from '../../_shared/dto/paged-query.dto';
import { GOB_RULES } from '../../_shared/ranks';

// ==================== MULTAS ====================

export class CreateMultaDto extends BaseDto {
  @ApiProperty({ example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4' })
  @IsUUID()
  playerUuid: string;

  @ApiProperty({ example: 500, maximum: GOB_RULES.multaMax })
  @IsInt()
  @Min(1)
  @Max(GOB_RULES.multaMax)
  amount: number;

  @ApiProperty({ example: 'Vandalismo en zona pública' })
  @IsString()
  @MaxLength(255)
  reason: string;

  @ApiPropertyOptional({
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    deprecated: true,
    description:
      'Deprecated: the officer is taken from the session; a value here must match it',
  })
  @IsOptional()
  @IsUUID()
  issuedBy?: string;

  @ApiPropertyOptional({
    type: Number,
    description: 'Related denuncia, if any',
  })
  @IsOptional()
  @IsInt()
  denunciaId?: number;

  @ApiPropertyOptional({
    example: '4.1',
    description:
      'Normativa article the fine cites; must exist in the stored Normativa',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d+(\.\d+)?$/)
  @MaxLength(8)
  article?: string;
}

export class UpdateMultaDto extends PartialType(
  OmitType(CreateMultaDto, ['playerUuid', 'issuedBy', 'article'] as const),
) {}

export class PayMultaDto extends BaseDto {}

export class CancelMultaDto extends BaseDto {
  @ApiPropertyOptional({
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    deprecated: true,
    description:
      'Deprecated: the officer is taken from the session; a value here must match it',
  })
  @IsOptional()
  @IsUUID()
  actorUuid?: string;

  @ApiPropertyOptional({ example: 'Multa anulada por error administrativo' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class ListMultasQueryDto extends PagedQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by fined player uuid' })
  @IsOptional()
  @IsUUID()
  player?: string;
}

// ==================== TASAS ====================

export class CreateTasaDto extends BaseDto {
  @ApiProperty({ example: 'Impuesto de parcela' })
  @IsString()
  @MaxLength(128)
  concept: string;

  @ApiProperty({ example: 'parcela', description: 'Free-form rate-card kind' })
  @IsString()
  @MaxLength(32)
  kind: string;

  @ApiProperty({ example: '500₽/parcela', description: 'Human-readable rate' })
  @IsString()
  @MaxLength(64)
  rate: string;

  @ApiPropertyOptional({ example: 500, default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  amount?: number = 0;

  @ApiPropertyOptional({
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    description: 'Officer performing the action, for the audit log',
  })
  @IsOptional()
  @IsUUID()
  actorUuid?: string;
}

export class UpdateTasaDto extends PartialType(CreateTasaDto) {
  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class ListTasasQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  kind?: string;

  @ApiPropertyOptional({ description: 'Filter by active/inactive' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  active?: boolean;
}

export class GetTesoreriaQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 365, default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  days?: number = 30;
}

// ==================== PAGOS (Tesorería → a player) ====================

export class CreatePagoDto extends BaseDto {
  @ApiProperty({
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    description: 'Minecraft uuid of the player who receives the money',
  })
  @IsUUID()
  payeeUuid: string;

  @ApiProperty({ example: 'Subvención para la obra del puerto' })
  @IsString()
  @MinLength(4)
  @MaxLength(255)
  concept: string;

  @ApiProperty({ example: 2500, description: 'Whole ₽, above zero' })
  @IsInt()
  @Min(1)
  @Max(2_000_000_000)
  amount: number;

  @ApiProperty({
    example: '1ee7e5f6-8e50-4b49-9ee6-b26cc1b5f365',
    description:
      'One id per payment attempt: a repeat with the same id pays only once',
  })
  @IsUUID()
  requestKey: string;
}
