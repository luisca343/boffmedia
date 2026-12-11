import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class RecipientSearchQueryDto {
  @ApiProperty({
    description: 'Start of the player name to look for',
    minLength: 2,
    maxLength: 32,
    example: 'Ash',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 32)
  q: string;
}
