import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class PlayerSearchQueryDto {
  @ApiProperty({
    description: 'Start of the player name to look for',
    minLength: 2,
    maxLength: 32,
    example: 'Lui',
  })
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  q: string;
}
