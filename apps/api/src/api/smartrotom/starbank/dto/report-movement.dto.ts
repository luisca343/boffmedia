import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * The four reasons «Reportar un problema» offers. They are not stored as an
 * enum: the moderation registry's own reason is always `other` and the label
 * below travels in `detail`, so staff read the player's words without a
 * migration to the moderation enum.
 */
export const MOVEMENT_REPORT_REASONS = {
  not_recognized: 'No reconozco este movimiento',
  wrong_amount: 'El importe no es correcto',
  not_received: 'No recibí lo acordado',
  other: 'Otro motivo',
} as const;

export type MovementReportReason = keyof typeof MOVEMENT_REPORT_REASONS;

export class ReportMovementDto {
  @ApiProperty({
    enum: Object.keys(MOVEMENT_REPORT_REASONS),
    example: 'not_recognized',
  })
  @IsIn(Object.keys(MOVEMENT_REPORT_REASONS))
  reason: MovementReportReason;

  @ApiPropertyOptional({ maxLength: 400 })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(400)
  detail?: string;
}
