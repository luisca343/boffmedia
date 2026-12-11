import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';

/** Most people one «Dividir» may name. */
export const MAX_REQUEST_PAYERS = 20;

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreatePaymentRequestDto {
  @ApiProperty({
    description:
      'Main account ids (from the recipients search) of the players asked to pay. Exactly one ' +
      'unless `split` is true.',
    type: [Number],
    example: [12],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_REQUEST_PAYERS)
  @IsInt({ each: true })
  @Min(1, { each: true })
  payerAccountIds: number[];

  @ApiProperty({
    description:
      'PokéDollars. With `split` false it is what EACH payer owes (one payer); with `split` true ' +
      'it is the TOTAL to divide.',
    example: 500,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  amount: number;

  @ApiProperty({
    description: 'What the money is for',
    example: 'Cena del sábado',
    minLength: 1,
    maxLength: 255,
  })
  @Transform(trim)
  @IsString()
  @Length(1, 255)
  concept: string;

  @ApiPropertyOptional({
    description:
      "The caller's account the money lands on. Defaults to their main account; must be theirs.",
    example: 3,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  requesterAccountId?: number;

  @ApiPropertyOptional({
    description:
      'Divide `amount` equally among the payers (Dividir) instead of asking each for `amount` ' +
      '(Pedir). Default false.',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  split?: boolean;

  @ApiPropertyOptional({
    description:
      'Only with `split`: count the caller as one more share («Contarme en el reparto»). ' +
      'Default false.',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  includeMe?: boolean;
}

export class PayPaymentRequestDto {
  @ApiPropertyOptional({
    description:
      'The payer account to pay from. Defaults to their main account; must be theirs.',
    example: 7,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  fromAccountId?: number;
}
