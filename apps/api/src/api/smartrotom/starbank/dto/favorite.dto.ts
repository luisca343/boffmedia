import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

export class AddFavoriteDto {
  @ApiProperty({
    description:
      "The player's MAIN account id (from the recipients search). Never a uuid.",
    example: 12,
  })
  @IsInt()
  @Min(1)
  accountId: number;
}
