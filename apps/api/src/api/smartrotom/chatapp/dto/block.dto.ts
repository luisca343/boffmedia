import { BaseDto } from '@api/_utils/dto/base.dto';
import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

/** One row of the caller's block list. */
export class BlockedPlayer {
  @ApiProperty({ description: 'Blocked player UUID' })
  uuid: string;

  @ApiProperty({ description: 'Blocked player username' })
  username: string;

  @ApiProperty({ description: 'When the block was made' })
  createdAt: Date;
}

/** What a player can say about a message. */
export const MESSAGE_REPORT_REASONS = [
  'spam',
  'harassment',
  'inappropriate',
  'impersonation',
] as const;

export type MessageReportReason = (typeof MESSAGE_REPORT_REASONS)[number];

// Extends BaseDto: the web helpers add body.server, which forbidNonWhitelisted would refuse.
export class ReportMessageDto extends BaseDto {
  @ApiProperty({ enum: MESSAGE_REPORT_REASONS, example: 'harassment' })
  @IsIn(MESSAGE_REPORT_REASONS)
  reason: MessageReportReason;
}

export class ReportMessageResult {
  @ApiProperty({ description: 'Moderation report id' })
  reportId: number;

  @ApiProperty({
    description: 'True when this player had already reported the message',
  })
  duplicate: boolean;
}
