import { ApiProperty } from '@nestjs/swagger';
import { AccountType } from '../enums/account-type.enum';

export class StarBankAccount {
  @ApiProperty({
    example: 1,
    description: 'Unique identifier for the account',
  })
  id: number;

  @ApiProperty({
    example: 'Main Account',
    description: 'Name of the account',
  })
  name: string;

  @ApiProperty({
    example: 1500,
    description: 'Current account balance in PokéDollars',
  })
  balance: number;

  @ApiProperty({
    example: AccountType.MAIN,
    description: 'Type of account',
    enum: AccountType,
  })
  type: AccountType;

  @ApiProperty({
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    description: 'UUID of the account owner',
    required: false,
  })
  uuid?: string;

  @ApiProperty({
    example: '/images/accounts/default.png',
    description: 'Image route/path for the account',
    required: false,
  })
  image?: string;

  @ApiProperty({
    enum: ['TITULAR', 'MIEMBRO'],
    example: 'TITULAR',
    description:
      "The caller's role on this account. Only set on the caller's own account list. A " +
      'MIEMBRO was invited to a shared account: they can read it and pay from it up to ' +
      'their daily limit, nothing else.',
    required: false,
  })
  role?: 'TITULAR' | 'MIEMBRO';

  @ApiProperty({
    example: 5000,
    nullable: true,
    description:
      "The caller's daily limit on this account when they are a MIEMBRO; null for a TITULAR " +
      '(no limit). Only set on the caller\'s own account list.',
    required: false,
  })
  dailyLimit?: number | null;

  @ApiProperty({
    example: 2,
    description:
      'How many players use the account (the Titular included). 1 means it is not shared. ' +
      "Only set on the caller's own account list.",
    required: false,
  })
  memberCount?: number;

  @ApiProperty({
    example: 'Teras',
    description:
      'Name of the account\'s Titular, so a MIEMBRO can read «de <titular>». Only set on ' +
      "the caller's own account list.",
    required: false,
  })
  ownerName?: string;
}
