import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';

/** The most garments one basket may hold. */
export const PB_BASKET_MAX = 24;

/** The longest gift note, as the ownership column holds it. */
export const PB_NOTE_MAX = 80;

/** A garment in the basket. There is no price field: the server prices from its catalogue. */
export class BasketLineDto {
  @ApiProperty({ example: 'luffy-torso', description: 'Garment id' })
  @IsString()
  @MinLength(1)
  @MaxLength(48)
  garmentId: string;

  @ApiPropertyOptional({
    example: '1ee7e5f6-8e50-4b49-9ee6-b26cc1b5f365',
    description:
      'Minecraft uuid of the player this garment is a gift for. The caller pays, the recipient owns it.',
  })
  @IsOptional()
  @IsUUID()
  giftTo?: string;

  @ApiPropertyOptional({
    example: 'Feliz cumple',
    description: `Note for the recipient, at most ${PB_NOTE_MAX} characters. Only read on a gift line.`,
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(PB_NOTE_MAX)
  note?: string;
}

export class QuoteDto extends BaseDto {
  @ApiProperty({
    type: [BasketLineDto],
    description: `1 to ${PB_BASKET_MAX} distinct garments`,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(PB_BASKET_MAX)
  @ArrayUnique(
    (line: BasketLineDto) => `${line.garmentId}|${line.giftTo ?? ''}`,
  )
  @ValidateNested({ each: true })
  @Type(() => BasketLineDto)
  lines: BasketLineDto[];
}

export class CheckoutDto extends QuoteDto {
  @ApiProperty({
    example: '1ee7e5f6-8e50-4b49-9ee6-b26cc1b5f365',
    description:
      'Idempotency key of this basket. Keep it across retries of the same lines; generate a new one when any line changes.',
  })
  @IsUUID()
  basketKey: string;

  @ApiProperty({
    example: 240,
    description:
      'The total the shopper was shown. A freshness check only: the charge is priced by the server.',
  })
  @IsInt()
  @Min(0)
  expectedTotal: number;
}
