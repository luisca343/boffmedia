import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsString, Matches, Max, Min } from 'class-validator';

export class HytaleWorldRequestDto {
  @ApiProperty({ description: 'Immutable engine ID returned by /engines' })
  @IsString()
  @Matches(/^hytale-[a-zA-Z0-9._-]{1,100}$/)
  engine!: string;

  @ApiProperty({
    description:
      'Signed Java long as decimal text. Never send a JavaScript number.',
    example: '12345',
  })
  @IsString()
  @Matches(/^-?\d{1,19}$/)
  seed!: string;
}

export class HytaleTileRequestDto extends HytaleWorldRequestDto {
  @ApiProperty() @IsInt() @Min(-125000) @Max(125000) tileX!: number;
  @ApiProperty() @IsInt() @Min(-125000) @Max(125000) tileZ!: number;
  @ApiProperty({
    description: 'Samples per side excluding the border',
    enum: [16, 32, 64],
  })
  @IsInt()
  @IsIn([16, 32, 64])
  samples!: number;
  @ApiProperty({
    description: 'Blocks per sample',
    enum: [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024],
  })
  @IsInt()
  @IsIn([1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024])
  step!: number;
}

export class HytalePointRequestDto extends HytaleWorldRequestDto {
  @ApiProperty() @IsInt() @Min(-2000000) @Max(2000000) x!: number;
  @ApiProperty() @IsInt() @Min(-2000000) @Max(2000000) z!: number;
}

export class HytaleEngineDto {
  @ApiProperty() id!: string;
  @ApiProperty() gameVersion!: string;
  @ApiProperty() patchline!: string;
  @ApiProperty() provider!: string;
  @ApiProperty() config!: string;
  @ApiProperty() configVersion!: string;
  @ApiProperty() accuracy!: string;
  @ApiProperty() chunkSize!: number;
  @ApiProperty() maxCoordinate!: number;
  @ApiProperty() schema!: number;
  @ApiProperty({ type: [String] }) structureCategories!: string[];
}

export class HytalePositionDto {
  @ApiProperty() x!: number;
  @ApiProperty() y!: number;
  @ApiProperty() z!: number;
}

export class HytaleMarkerDto extends HytalePositionDto {
  @ApiProperty() id!: string;
  @ApiProperty() category!: string;
  @ApiProperty() name!: string;
}

export class HytaleWorldDto {
  @ApiProperty() engine!: string;
  @ApiProperty() seed!: string;
  @ApiProperty() effectiveSeed!: number;
  @ApiProperty({ type: [HytalePositionDto] }) spawns!: HytalePositionDto[];
  @ApiProperty({ type: [HytaleMarkerDto] }) markers!: HytaleMarkerDto[];
  @ApiProperty() accuracy!: string;
  @ApiProperty({ type: [String] }) coverage!: string[];
}

export class HytaleBiomeDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() zone!: string;
  @ApiProperty({ description: '24-bit RGB integer' }) color!: number;
}

export class HytaleTileDto {
  @ApiProperty() schema!: number;
  @ApiProperty() engine!: string;
  @ApiProperty() x0!: number;
  @ApiProperty() z0!: number;
  @ApiProperty() samples!: number;
  @ApiProperty() step!: number;
  @ApiProperty({ type: [HytaleBiomeDto] }) palette!: HytaleBiomeDto[];
  @ApiProperty({
    type: [Number],
    description:
      '(samples + 2)^2 palette indices, row-major, with a one-sample border',
  })
  biome!: number[];
  @ApiProperty({
    type: [Number],
    description: 'Signed 32-bit generator terrain heights, before decoration',
  })
  surfaceY!: number[];
  @ApiProperty({
    type: [Number],
    description: 'Overview fluid mask; does not model final block occupancy',
  })
  fluid!: number[];
}

export class HytalePointDto {
  @ApiProperty() x!: number;
  @ApiProperty() z!: number;
  @ApiProperty() biome!: string;
  @ApiProperty() zone!: string;
  @ApiProperty() surfaceY!: number;
  @ApiProperty() accuracy!: string;
}
