import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/** Query string of GET history/:uuid. Both optional: no params returns the whole history. */
export class HistoryQueryDto {
  @ApiPropertyOptional({
    description: 'Maximum number of rounds to return',
    minimum: 1,
    maximum: 50,
    example: 11,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Only rounds with an id lower than this one (the page cursor)',
    minimum: 1,
    example: 40,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  before?: number;
}
