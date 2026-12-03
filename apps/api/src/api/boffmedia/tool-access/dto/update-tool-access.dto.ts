import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString } from 'class-validator';
import { TOOL_ACCESS_STATES } from '@boffmedia/tool-access';

export class UpdateToolAccessDto {
  @ApiProperty({ enum: TOOL_ACCESS_STATES })
  @IsString()
  @IsIn(TOOL_ACCESS_STATES)
  state!: (typeof TOOL_ACCESS_STATES)[number];
}
