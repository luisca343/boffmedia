import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';
import { OFICIOS, type OficioId } from './oficios.constants';

export class OficioReportDto {
  @ApiProperty({ enum: OFICIOS })
  @IsIn(OFICIOS)
  id: OficioId;

  @ApiProperty({
    type: [String],
    description: 'Every player the game server has in the group right now',
  })
  @IsArray()
  @ArrayMaxSize(5000)
  @IsUUID('all', { each: true })
  uuids: string[];
}

export class SyncOficiosDto extends BaseDto {
  @ApiProperty({
    type: [OficioReportDto],
    description: 'Only the trades whose group exists on the game server',
  })
  @IsArray()
  @ArrayMaxSize(OFICIOS.length)
  @ArrayUnique((item: OficioReportDto) => item?.id)
  @ValidateNested({ each: true })
  @Type(() => OficioReportDto)
  oficios: OficioReportDto[];
}
