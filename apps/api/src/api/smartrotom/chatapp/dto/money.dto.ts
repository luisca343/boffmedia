import { BaseDto } from '@api/_utils/dto/base.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Longest concept a player can attach to a payment in a chat. */
export const MONEY_CONCEPT_MAX = 60;

// Extends BaseDto: the web helpers add body.server, which forbidNonWhitelisted would refuse.
// Accounts are never a field: the server pays from the caller's MAIN account to the DM peer's MAIN.
export class MoneyMessageDto extends BaseDto {
  @ApiProperty({
    description: 'Amount in PokéDollars (same range Starbank accepts)',
    example: 500,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  amount: number;

  @ApiPropertyOptional({
    description: 'What the money is for',
    maxLength: MONEY_CONCEPT_MAX,
    example: 'Para la cena',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(MONEY_CONCEPT_MAX)
  concept?: string;
}
