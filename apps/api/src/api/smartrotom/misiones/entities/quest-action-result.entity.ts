import { ApiProperty } from '@nestjs/swagger';

export const QUEST_ACTION_STATUSES = [
  'ACTIVE',
  'COMPLETED',
  'AVAILABLE',
  'NOT_STARTED',
] as const;

export type QuestActionStatus = (typeof QUEST_ACTION_STATUSES)[number];

export class QuestActionResult {
  @ApiProperty({ description: 'Quest id the action ran on', example: 12 })
  questId: number;

  @ApiProperty({
    description: "The quest's status for this player after the action",
    enum: QUEST_ACTION_STATUSES,
    example: 'ACTIVE',
  })
  status: QuestActionStatus;
}
