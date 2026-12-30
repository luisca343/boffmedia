import { BaseDto } from '@api/_utils/dto/base.dto';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Length,
  NotEquals,
} from 'class-validator';
import { TransactionType } from '../enums/transaction-type.enum';

const MOVEMENT_TYPES = [
  TransactionType.AJUSTE,
  TransactionType.DERROTA_ENTRENADOR,
] as const;

/** Money the game has already given to a player or taken from them (mod-only). */
export class SettleMovementDto extends BaseDto {
  @ApiProperty({
    description: 'Stable UUID of the movement, the same on every retry',
  })
  @IsUUID('4')
  operationId: string;

  @ApiProperty({ description: 'UUID of the player' })
  @IsUUID()
  uuid: string;

  @ApiProperty({
    description: 'PokéDollars to add, or to take if negative',
    example: -250,
  })
  @IsInt()
  @NotEquals(0)
  delta: number;

  @ApiProperty({
    description: 'Category in the history: a trainer prize or anything else',
    enum: MOVEMENT_TYPES,
  })
  @IsIn(MOVEMENT_TYPES)
  type: (typeof MOVEMENT_TYPES)[number];

  @ApiProperty({
    description: 'Shown as is in the history',
    example: '[JUEGO] Pago en partida',
  })
  @IsString()
  @Length(1, 255)
  concept: string;
}
