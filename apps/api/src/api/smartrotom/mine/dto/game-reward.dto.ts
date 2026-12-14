import { BaseDto } from '@api/_utils/dto/base.dto';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsArray,
  ArrayMaxSize,
  ArrayUnique,
  ValidateNested,
  IsNumber,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

class GameRewardDto {
  @ApiProperty({
    description: 'Reward ID',
    example: 1,
  })
  @IsNumber()
  @Min(1)
  id: number;

  @ApiProperty({
    description:
      'Accepted for compatibility and ignored: the server always uses the reward table value',
    example: 100,
  })
  @IsNumber()
  @Min(1)
  value: number;
}

export class EndGameDto extends BaseDto {
  @ApiProperty({
    description: 'Player UUID',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @IsString()
  @IsUUID()
  uuid: string;

  @ApiProperty({
    description:
      'Array of rewards obtained in the game (at most 5, distinct ids)',
    type: [GameRewardDto],
  })
  @IsArray()
  @ArrayMaxSize(5)
  @ArrayUnique((r: GameRewardDto) => r.id)
  @ValidateNested({ each: true })
  @Type(() => GameRewardDto)
  rewards: GameRewardDto[];
}
