import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PersonRefEntity } from '../../../_shared/entities/person-ref.entity';

export class GobiernoViaEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'A-1' })
  code: string;

  @ApiProperty({ example: 'Autovía Norte' })
  name: string;

  @ApiProperty({
    enum: [
      'referencia',
      'autopista',
      'nacional',
      'comarcal',
      'rural',
      'urbana',
    ],
  })
  category: string;

  @ApiProperty({ enum: ['gobierno', 'municipio', 'concesion'] })
  ownership: string;

  @ApiPropertyOptional({ example: 90, nullable: true })
  requestedSpeed: number | null;

  @ApiProperty({
    example: '2026-12-17T10:00:00.000Z',
    description: 'Revision token: send it back as expectedRevision',
  })
  revision: string;

  @ApiProperty({ type: PersonRefEntity })
  createdBy: PersonRefEntity;

  @ApiProperty()
  createdAt: Date;
}

export class GobiernoActivoEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'gantry' })
  type: string;

  @ApiProperty({ example: 'seg-0042' })
  segmentKey: string;

  @ApiProperty({ example: 40, minimum: 0, maximum: 100 })
  positionPercent: number;

  @ApiProperty({ enum: ['ab', 'ba'] })
  direction: string;

  @ApiProperty({ enum: ['operativo', 'danado', 'ausente', 'retirado'] })
  state: string;

  @ApiPropertyOptional({ example: 12, nullable: true })
  signId: number | null;

  @ApiProperty({
    example: '2026-12-17T10:00:00.000Z',
    description: 'Revision token: send it back as expectedRevision',
  })
  revision: string;

  @ApiProperty({ type: PersonRefEntity })
  createdBy: PersonRefEntity;

  @ApiProperty()
  createdAt: Date;
}
