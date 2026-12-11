import { ApiProperty } from '@nestjs/swagger';

/**
 * A player the send-money picker may offer. Deliberately carries no uuid and no
 * balance: the picker pays to `accountId`, and nothing else about the player is
 * the caller's business.
 */
export class StarBankRecipient {
  @ApiProperty({ example: 'TrainerAsh', description: 'Minecraft name' })
  name: string;

  @ApiProperty({
    example: 12,
    description: "The player's main account, where a payment lands",
  })
  accountId: number;

  @ApiProperty({
    example: true,
    description: 'The player has SmartRotom open right now',
  })
  online: boolean;

  @ApiProperty({
    example: '2026-12-11T10:30:00.000Z',
    nullable: true,
    type: String,
    description:
      'When an offline player last closed SmartRotom; null while online or when never recorded',
  })
  lastSeen: string | null;
}
