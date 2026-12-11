import { ApiProperty } from '@nestjs/swagger';

export const SHARED_ACCOUNT_ROLES = ['TITULAR', 'MIEMBRO'] as const;
export const ACCOUNT_INVITE_STATUSES = [
  'pending',
  'accepted',
  'declined',
] as const;

/**
 * A player who uses a shared account, as another user of that account sees them. Identified
 * by the player's MAIN account id (the same handle the recipients search hands out): no uuid.
 */
export class StarBankAccountMember {
  @ApiProperty({ example: 'Teras' })
  name: string;

  @ApiProperty({
    description:
      "The player's main account id: the handle for PATCH/DELETE accounts/:id/members/:memberAccountId",
    example: 12,
  })
  memberAccountId: number;

  @ApiProperty({ enum: SHARED_ACCOUNT_ROLES, example: 'MIEMBRO' })
  role: 'TITULAR' | 'MIEMBRO';

  @ApiProperty({ description: 'True for the caller', example: false })
  isYou: boolean;

  @ApiProperty({
    nullable: true,
    description:
      'Daily limit of a MIEMBRO; null = no daily cap (Titular always null; for a Miembro it only exists when the Titular chose it)',
    example: 5000,
  })
  dailyLimit: number | null;

  @ApiProperty({
    description: 'Moved out of the account today by this player',
    example: 1200,
  })
  spentToday: number;
}

/** An invitation to use a shared account. uuids stay server-side. */
export class StarBankAccountInvite {
  @ApiProperty({ example: 7 })
  id: number;

  @ApiProperty({ example: 31 })
  accountId: number;

  @ApiProperty({ example: 'Gastos del piso' })
  accountName: string;

  @ApiProperty({
    description: 'Who sent it (the account Titular)',
    example: 'Teras',
  })
  inviterName: string;

  @ApiProperty({
    description: 'Who it was sent to',
    example: 'Bonnie',
  })
  inviteeName: string;

  @ApiProperty({
    nullable: true,
    description:
      'The daily limit the invitee starts with; null = no daily cap (set explicitly by the Titular)',
    example: 5000,
  })
  dailyLimit: number | null;

  @ApiProperty({ enum: ACCOUNT_INVITE_STATUSES, example: 'pending' })
  status: 'pending' | 'accepted' | 'declined';

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}

/** Everyone who uses a shared account, plus (Titular only) the invitations still open. */
export class StarBankAccountSharing {
  @ApiProperty({ type: [StarBankAccountMember] })
  members: StarBankAccountMember[];

  @ApiProperty({
    type: [StarBankAccountInvite],
    description: 'Pending invitations; empty unless the caller is the Titular',
  })
  invites: StarBankAccountInvite[];
}
