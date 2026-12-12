import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class NoteSearchQueryDto {
  @ApiProperty({
    description: 'Text to find in note titles and bodies',
    minLength: 2,
    maxLength: 64,
    example: 'pociones',
  })
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  q: string;
}
