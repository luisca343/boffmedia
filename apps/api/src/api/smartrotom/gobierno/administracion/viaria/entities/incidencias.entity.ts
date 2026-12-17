import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PersonRefEntity } from '../../../_shared/entities/person-ref.entity';

export class GobiernoIncidenciaEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Bache en el carril derecho' })
  title: string;

  @ApiProperty({ enum: ['urgente', 'alta', 'normal'] })
  priority: string;

  @ApiProperty({ example: 'seg-0042' })
  segmentKey: string;

  @ApiPropertyOptional({ example: 3, nullable: true })
  assetId: number | null;

  @ApiPropertyOptional({ enum: ['danado', 'ausente'], nullable: true })
  anomaly: string | null;

  @ApiProperty()
  description: string;

  @ApiPropertyOptional({ nullable: true })
  evidenceText: string | null;

  @ApiPropertyOptional({ nullable: true })
  evidenceUrl: string | null;

  @ApiProperty()
  cutConfirmed: boolean;

  @ApiProperty({ enum: ['pendiente', 'en_revision', 'resuelta'] })
  state: string;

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

export class GobiernoObraHistorialEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty()
  at: Date;

  @ApiProperty({ type: PersonRefEntity })
  actor: PersonRefEntity;

  @ApiPropertyOptional({ nullable: true })
  from: string | null;

  @ApiProperty()
  to: string;

  @ApiPropertyOptional({ nullable: true })
  reason: string | null;
}

export class GobiernoObraEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Sustitución de firme' })
  action: string;

  @ApiProperty({ example: 'seg-0042' })
  segmentKey: string;

  @ApiProperty({ enum: ['manual', 'issue'] })
  origin: string;

  @ApiPropertyOptional({ example: 4, nullable: true })
  incidentId: number | null;

  @ApiProperty()
  plannedStart: Date;

  @ApiProperty()
  plannedEnd: Date;

  @ApiProperty()
  reason: string;

  @ApiProperty()
  closesRoad: boolean;

  @ApiPropertyOptional({ enum: ['both', 'ab', 'ba'], nullable: true })
  closureDirection: string | null;

  @ApiProperty({
    enum: ['programada', 'en_curso', 'en_pausa', 'finalizada', 'cancelada'],
  })
  state: string;

  @ApiPropertyOptional({
    enum: ['pendiente_de_aplicar'],
    nullable: true,
    description:
      'A closure is only recorded until Roads can apply it. Set while the work is active and closes the road.',
  })
  closureStatus: 'pendiente_de_aplicar' | null;

  @ApiProperty({
    example: '2026-12-17T10:00:00.000Z',
    description: 'Revision token: send it back as expectedRevision',
  })
  revision: string;

  @ApiProperty({ type: PersonRefEntity })
  createdBy: PersonRefEntity;

  @ApiProperty()
  createdAt: Date;

  @ApiPropertyOptional({
    type: [GobiernoObraHistorialEntity],
    description: 'Only on the detail view, oldest first.',
  })
  history?: GobiernoObraHistorialEntity[];
}
