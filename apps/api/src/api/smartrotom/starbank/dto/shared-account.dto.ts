import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, Max, Min, ValidateIf } from 'class-validator';

/** The daily limit a pill offers by default (spec RF-40). */
export const DEFAULT_DAILY_LIMIT = 5000;
/** Upper bound, only so the value always fits a safe integer in the ledger sums. */
export const MAX_DAILY_LIMIT = 1_000_000_000_000;

export class InviteMemberDto {
  @ApiProperty({
    description:
      "The invited player's MAIN account id (from the recipients search). Never a uuid.",
    example: 12,
  })
  @IsInt()
  @Min(1)
  inviteeAccountId: number;

  @ApiPropertyOptional({
    description:
      'PokéDollars the member may move out of the account per day. Omitted = 5000; null = no daily cap (an explicit choice of the Titular); 0 = cannot pay.',
    example: DEFAULT_DAILY_LIMIT,
    minimum: 0,
    nullable: true,
  })
  @ValidateIf((o: InviteMemberDto) => o.dailyLimit != null)
  @IsInt()
  @Min(0)
  @Max(MAX_DAILY_LIMIT)
  dailyLimit?: number | null;
}

export class SetMemberLimitDto {
  @ApiProperty({
    description:
      'New daily limit; applies from the next transfer. null = no daily cap; required (send null on purpose, never omit).',
    example: 2000,
    minimum: 0,
    nullable: true,
  })
  @ValidateIf((o: SetMemberLimitDto) => o.dailyLimit !== null)
  @IsInt()
  @Min(0)
  @Max(MAX_DAILY_LIMIT)
  dailyLimit: number | null;
}
