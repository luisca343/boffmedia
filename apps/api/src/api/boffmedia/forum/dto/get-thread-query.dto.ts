import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

export class GetThreadQueryDto {
  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description:
      'Read the thread without counting a view. Omitted or false keeps the original behaviour (every call counts one view), so old clients are unaffected. Send `noView=1` on refetches after a vote or reply.',
  })
  @IsOptional()
  // A query string carries text: `Type(() => Boolean)` would make "false" truthy.
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  noView?: boolean;
}
