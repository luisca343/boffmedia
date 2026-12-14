import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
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
}
