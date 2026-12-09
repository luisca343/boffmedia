import { ApiProperty } from '@nestjs/swagger';

export class DungeonRecentRun {
  @ApiProperty({ description: 'Stage the party reached', example: 4 })
  etapaFinal: number;

  @ApiProperty({ description: 'Floors cleared', example: 3 })
  pisosSuperados: number;

  @ApiProperty({ description: 'Whether the run was completed', example: true })
  completada: boolean;

  @ApiProperty({ description: 'Run duration in milliseconds', example: 725000 })
  duracionMs: number;

  @ApiProperty({
    description: 'Deaths of this player in the run',
    example: 1,
  })
  muertes: number;

  @ApiProperty({
    description: 'Whether this player abandoned the run',
    example: false,
  })
  abandono: boolean;

  @ApiProperty({
    description: 'Names of everyone in the party, this player included',
    type: [String],
    example: ['Ana', 'Biel'],
  })
  party: string[];

  @ApiProperty({ description: 'Run end timestamp' })
  fecha: Date;
}
