import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { BaseDto } from '@api/_utils/dto/base.dto';

/** Minecraft's world border caps block coordinates at +/- 30,000,000. */
const COORD_LIMIT = 30_000_000;

export class CreateNoteCaptureDto extends BaseDto {
  @ApiProperty({
    description: 'Captured text (1..2000 characters)',
    example: 'Comprar bayas para la cria',
  })
  @IsString()
  @Length(1, 2000)
  text: string;

  @ApiProperty({
    description: "Where it was captured; 'juego' may carry coordinates",
    enum: ['web', 'juego'],
    required: false,
    example: 'web',
  })
  @IsOptional()
  @IsIn(['web', 'juego'])
  source?: 'web' | 'juego';

  @ApiProperty({
    description: 'Block X (only with source juego; x, y and z go together)',
    required: false,
    example: 120,
  })
  @IsOptional()
  @IsInt()
  @Min(-COORD_LIMIT)
  @Max(COORD_LIMIT)
  x?: number;

  @ApiProperty({
    description: 'Block Y',
    required: false,
    example: 64,
  })
  @IsOptional()
  @IsInt()
  @Min(-COORD_LIMIT)
  @Max(COORD_LIMIT)
  y?: number;

  @ApiProperty({
    description: 'Block Z',
    required: false,
    example: -300,
  })
  @IsOptional()
  @IsInt()
  @Min(-COORD_LIMIT)
  @Max(COORD_LIMIT)
  z?: number;

  @ApiProperty({
    description: 'Dimension id (only with source juego)',
    required: false,
    example: 'minecraft:overworld',
  })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  @Matches(/^[A-Za-z0-9_.:/-]+$/)
  dimension?: string;
}

export class AppendNoteCaptureDto extends BaseDto {
  @ApiProperty({
    description: 'Note (the caller must be able to edit it) to append to',
    example: 12,
  })
  @IsInt()
  @Min(1)
  documentId: number;
}

export class NoteCapture {
  @ApiProperty({ example: 4, description: 'Capture ID' })
  id: number;

  @ApiProperty({ example: 'Comprar bayas para la cria' })
  text: string;

  @ApiProperty({ enum: ['web', 'juego'], example: 'web' })
  source: 'web' | 'juego';

  @ApiProperty({ type: Number, nullable: true, example: 120 })
  x: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 64 })
  y: number | null;

  @ApiProperty({ type: Number, nullable: true, example: -300 })
  z: number | null;

  @ApiProperty({ type: String, nullable: true, example: 'minecraft:overworld' })
  dimension: string | null;

  @ApiProperty({ type: Date })
  createdAt: Date;
}

export class ConvertNoteCaptureResponse {
  @ApiProperty({ example: 31, description: 'ID of the note created' })
  id: number;

  @ApiProperty({ example: true })
  success: boolean;
}

export class AppendNoteCaptureResponse {
  @ApiProperty({ example: 12, description: 'ID of the note appended to' })
  documentId: number;

  @ApiProperty({ example: true })
  success: boolean;
}
