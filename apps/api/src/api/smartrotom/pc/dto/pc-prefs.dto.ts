import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';

export class PcBoxMetaDto {
  @ApiProperty({ example: 3, minimum: 0, maximum: 29 })
  @IsInt()
  @Min(0)
  @Max(29)
  box: number;

  @ApiProperty({ required: false, maxLength: 40, example: 'Competitivo' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  name?: string;

  @ApiProperty({ required: false, maxLength: 32, example: 'forest' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  theme?: string;
}

export class PcSavedViewDto {
  @ApiProperty({ maxLength: 64, example: 'v-1' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  id: string;

  @ApiProperty({ maxLength: 40, example: 'Shinies' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  name: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Opaque filter state, owned by the client',
  })
  @IsObject()
  filters: Record<string, unknown>;

  @ApiProperty({ required: false, maxLength: 80, example: 'pikachu' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string;
}

export class PcPrefsSettingsDto {
  @ApiProperty({ required: false, example: true })
  @IsOptional()
  @IsBoolean()
  tileMarks?: boolean;

  @ApiProperty({ required: false, minimum: 0, example: 1765540000000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  lastVisit?: number;
}

export class UpsertPcPrefsDto extends BaseDto {
  @ApiProperty({ type: PcBoxMetaDto, isArray: true, maxItems: 30 })
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => PcBoxMetaDto)
  boxMeta: PcBoxMetaDto[];

  @ApiProperty({ type: PcSavedViewDto, isArray: true, maxItems: 50 })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PcSavedViewDto)
  savedViews: PcSavedViewDto[];

  @ApiProperty({ type: PcPrefsSettingsDto })
  @IsObject()
  @ValidateNested()
  @Type(() => PcPrefsSettingsDto)
  settings: PcPrefsSettingsDto;
}
