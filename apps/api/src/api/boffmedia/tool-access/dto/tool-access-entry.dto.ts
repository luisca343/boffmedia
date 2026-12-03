import { ApiProperty } from '@nestjs/swagger';
import { TOOL_ACCESS_STATES } from '@boffmedia/tool-access';

export class ToolAccessEntryDto {
  @ApiProperty({ example: 'pokemon.tcgpocket' })
  toolId!: string;

  @ApiProperty({ type: String, nullable: true, example: null })
  parentId!: string | null;

  @ApiProperty({
    enum: TOOL_ACCESS_STATES,
    description: "The tool's own state (override or catalog default).",
  })
  state!: (typeof TOOL_ACCESS_STATES)[number];

  @ApiProperty({ enum: TOOL_ACCESS_STATES })
  defaultState!: (typeof TOOL_ACCESS_STATES)[number];

  @ApiProperty({ description: 'True while an override row exists.' })
  overridden!: boolean;

  @ApiProperty({
    enum: TOOL_ACCESS_STATES,
    description: 'Most restrictive state along the parent chain.',
  })
  effectiveState!: (typeof TOOL_ACCESS_STATES)[number];
}
