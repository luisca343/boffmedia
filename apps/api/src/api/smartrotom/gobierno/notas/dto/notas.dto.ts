import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsString, MaxLength, Min } from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';
import { GOB_CASO_KINDS } from '@/_db/schema/SmartRotomGobierno';

export class NotasQueryDto extends BaseDto {
  @ApiProperty({ enum: GOB_CASO_KINDS, example: 'denuncia' })
  @IsIn(GOB_CASO_KINDS)
  kind: (typeof GOB_CASO_KINDS)[number];

  @ApiProperty({ example: 12, type: Number })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  id: number;
}

export class CreateNotaDto extends BaseDto {
  @ApiProperty({ example: 'El vecino también hizo ruido el sábado.' })
  @IsString()
  @MaxLength(1000)
  text: string;
}
