import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';

/** The most distinct pieces one purchase may hold. */
export const BIDKEA_CHECKOUT_MAX_LINES = 40;

/** A piece in the basket. There is no price field: the server prices from its catalogue. */
export class CheckoutLineDto {
  @ApiProperty({ example: 'piano', description: 'Piece slug' })
  @IsString()
  @MaxLength(64)
  @Matches(/^[a-z0-9-]+$/)
  slug: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: 99 })
  @IsInt()
  @Min(1)
  @Max(99)
  qty: number;
}

/** The longest note a gift may carry (RF-70). */
export const BIDKEA_GIFT_NOTE_MAX = 80;

/**
 * Who a gift is for, by player name. Never a uuid: the server resolves the name through the player
 * directory (rotom_users), so a client cannot route pieces to an account it only guessed.
 */
export class CheckoutGiftDto {
  @ApiProperty({ example: 'Nerea_22', description: 'Recipient player name' })
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  to: string;

  @ApiProperty({
    required: false,
    example: '¡Para tu casa nueva!',
    maxLength: BIDKEA_GIFT_NOTE_MAX,
    description: 'Optional note shown to the recipient in Recogida',
  })
  @IsOptional()
  @IsString()
  @MaxLength(BIDKEA_GIFT_NOTE_MAX)
  note?: string;
}

export class CheckoutBodyDto extends BaseDto {
  @ApiProperty({
    example: '1ee7e5f6-8e50-4b49-9ee6-b26cc1b5f365',
    description:
      'Idempotency key of this purchase. Keep it across retries of the same lines; generate a new one for any new attempt.',
  })
  @IsUUID()
  key: string;

  @ApiProperty({
    type: [CheckoutLineDto],
    description: `1 to ${BIDKEA_CHECKOUT_MAX_LINES} distinct pieces`,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(BIDKEA_CHECKOUT_MAX_LINES)
  @ArrayUnique((line: CheckoutLineDto) => line.slug)
  @ValidateNested({ each: true })
  @Type(() => CheckoutLineDto)
  lines: CheckoutLineDto[];

  @ApiProperty({
    example: 380,
    minimum: 1,
    description:
      'The total the player was shown. The server still prices every line itself, and refuses a new purchase with BIDKEA_PRICE_CHANGED when its total differs (a retry of an existing key is never refused for it).',
  })
  @IsInt()
  @Min(1)
  expectedTotal: number;

  @ApiProperty({
    type: CheckoutGiftDto,
    required: false,
    description:
      'Makes the purchase a gift: exactly one regular piece, qty 1, paid by the caller and delivered to the recipient.',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => CheckoutGiftDto)
  gift?: CheckoutGiftDto;
}
