import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsISO8601, IsOptional, Max, Min } from 'class-validator';

/** Hard server-side cap for `limit` on the registries endpoint. */
export const REGISTRIES_MAX_LIMIT = 500;

export class RegistriesQueryDto {
  @ApiPropertyOptional({
    description:
      'Only registries caught or seen at or after this instant (ISO 8601).',
    example: '2026-09-03T00:00:00.000Z',
  })
  @IsOptional()
  @IsISO8601()
  since?: string;

  @ApiPropertyOptional({
    description: `Maximum number of registries, newest first (1-${REGISTRIES_MAX_LIMIT}).`,
    default: 20,
    minimum: 1,
    maximum: REGISTRIES_MAX_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(REGISTRIES_MAX_LIMIT)
  limit?: number;
}
