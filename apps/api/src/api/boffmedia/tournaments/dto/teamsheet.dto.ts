import { ValidationPipe } from '@nestjs/common';
import { z } from 'zod';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class TeamsheetMonDto {
  @ApiPropertyOptional({ description: 'Slot number (1-6).' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(6)
  slot?: number;

  @ApiPropertyOptional({ description: 'National dex number (sprite lookup).' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  dex?: number;

  @ApiProperty()
  @IsString()
  @MaxLength(64)
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  item?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  ability?: string;

  @ApiPropertyOptional({ description: 'Tera type.' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  tera?: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(4)
  @IsString({ each: true })
  @MaxLength(48, { each: true })
  moves: string[];
}

/** Open teamsheet of one entrant (visible to their current-round opponent). */
export class TeamsheetDto {
  @ApiProperty({ type: [TeamsheetMonDto] })
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => TeamsheetMonDto)
  mons: TeamsheetMonDto[];
}

// Strict hot path for already typed JSON. Preserve the existing DTO conversion
// and validation errors for legacy clients (including string slot numbers).
const sheetInput = z.strictObject({
  mons: z
    .array(
      z.strictObject({
        slot: z.number().int().min(1).max(6).optional(),
        dex: z.number().int().min(1).optional(),
        name: z.string().max(64),
        item: z.string().max(64).optional(),
        ability: z.string().max(64).optional(),
        tera: z.string().max(16).optional(),
        moves: z.array(z.string().max(48)).max(4),
      }),
    )
    .max(6),
});
const fallback = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});
export const sheetPipe = {
  transform(body: unknown): TeamsheetDto | Promise<TeamsheetDto> {
    const input = sheetInput.safeParse(body);
    if (input.success) return input.data;
    return fallback.transform(body, { type: 'body', metatype: TeamsheetDto });
  },
};
