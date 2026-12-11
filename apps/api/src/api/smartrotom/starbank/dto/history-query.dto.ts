import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsISO8601, IsOptional, Max, Min } from 'class-validator';

/**
 * Paging and range for the two transaction-history reads. Rows come back newest
 * first by id, so `before` (an exclusive id cursor) walks a period page by page
 * without the duplicates a date cursor would give on equal timestamps.
 */
export class HistoryQueryDto {
  @ApiPropertyOptional({
    description: 'Rows per page',
    minimum: 1,
    maximum: 500,
    default: 50,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit: number = 50;

  @ApiPropertyOptional({
    description:
      'Exclusive id cursor: only rows with an id lower than this are returned',
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  before?: number;

  @ApiPropertyOptional({
    description: 'Inclusive start instant (ISO 8601)',
    example: '2026-12-01T00:00:00.000Z',
  })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({
    description: 'Exclusive end instant (ISO 8601)',
    example: '2027-01-01T00:00:00.000Z',
  })
  @IsOptional()
  @IsISO8601()
  to?: string;
}
