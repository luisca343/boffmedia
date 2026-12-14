import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PersonRefEntity } from '../../_shared/entities/person-ref.entity';

export class GobiernoDenunciaEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'DEN-4F2A9C' })
  code: string;

  @ApiPropertyOptional({ nullable: true })
  town?: string | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  plotNumber?: number | null;

  @ApiPropertyOptional({ type: PersonRefEntity, nullable: true })
  accused?: PersonRefEntity | null;

  @ApiProperty({ type: PersonRefEntity })
  reporter: PersonRefEntity;

  @ApiProperty({ example: 'ruido' })
  category: string;

  @ApiProperty({ example: 'pending' })
  status: string;

  @ApiProperty()
  description: string;

  @ApiPropertyOptional({ nullable: true })
  resolution?: string | null;

  @ApiPropertyOptional({ type: PersonRefEntity, nullable: true })
  resolvedBy?: PersonRefEntity | null;

  @ApiPropertyOptional({ nullable: true })
  resolvedAt?: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class GobiernoDenunciaListEntity {
  @ApiProperty({ type: [GobiernoDenunciaEntity] })
  items: GobiernoDenunciaEntity[];

  @ApiProperty({ example: 12 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  pageSize: number;
}

export class GobiernoBuscadoOutcomeEntity {
  @ApiPropertyOptional({ type: PersonRefEntity, nullable: true })
  captor?: PersonRefEntity | null;

  @ApiPropertyOptional({
    type: PersonRefEntity,
    nullable: true,
    description:
      'Who was paid the bounty. Reserved for the wanted person when the payee is not the captor',
  })
  payee?: PersonRefEntity | null;

  @ApiProperty({
    enum: ['aviso', 'oficial', 'nadie'],
    description:
      'aviso: paid to the citizen who sent a sighting; oficial: to the captor; nadie: not paid',
  })
  paidFor: 'aviso' | 'oficial' | 'nadie';
}

export class GobiernoBuscadoEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'BUS-4F2A9C' })
  code: string;

  @ApiProperty({ type: PersonRefEntity })
  player: PersonRefEntity;

  @ApiProperty({ example: 'high', enum: ['low', 'medium', 'high', 'critical'] })
  severity: string;

  @ApiProperty({ example: 'active' })
  status: string;

  @ApiProperty({ example: 500 })
  bounty: number;

  @ApiProperty()
  offense: string;

  @ApiProperty({ type: PersonRefEntity })
  reportedBy: PersonRefEntity;

  @ApiPropertyOptional({ nullable: true })
  lastSeen?: string | null;

  @ApiPropertyOptional({ nullable: true })
  notes?: string | null;

  @ApiPropertyOptional({ type: PersonRefEntity, nullable: true })
  capturedBy?: PersonRefEntity | null;

  @ApiPropertyOptional({ nullable: true })
  capturedAt?: Date | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  payoutTxId?: number | null;

  @ApiProperty({
    example: 3,
    description: 'Avisos received (pending or confirmed)',
  })
  noticeCount: number;

  @ApiPropertyOptional({
    type: GobiernoBuscadoOutcomeEntity,
    nullable: true,
    description: 'Only once the order is captured',
  })
  outcome?: GobiernoBuscadoOutcomeEntity | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class GobiernoBuscadoListEntity {
  @ApiProperty({ type: [GobiernoBuscadoEntity] })
  items: GobiernoBuscadoEntity[];

  @ApiProperty({ example: 5 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  pageSize: number;
}

export class GobiernoPatrullaEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Ronda nocturna — Mizu' })
  label: string;

  @ApiProperty({ example: '22:00' })
  fromTime: string;

  @ApiProperty({ example: '06:00' })
  toTime: string;

  @ApiPropertyOptional({ nullable: true })
  zone?: string | null;

  @ApiProperty({ example: 'rest' })
  status: string;

  @ApiProperty({ type: [PersonRefEntity] })
  officers: PersonRefEntity[];

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class GobiernoBitacoraEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiPropertyOptional({ type: Number, nullable: true })
  patrullaId?: number | null;

  @ApiProperty({ type: PersonRefEntity })
  officer: PersonRefEntity;

  @ApiProperty()
  text: string;

  @ApiProperty({ example: 'info', enum: ['ok', 'warn', 'danger', 'info'] })
  tone: string;

  @ApiProperty()
  createdAt: Date;
}

export class GobiernoAvisoEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'V-0001' })
  code: string;

  @ApiProperty()
  buscadoId: number;

  @ApiProperty({ example: 'BUS-4F2A9C' })
  buscadoCode: string;

  @ApiProperty({
    type: PersonRefEntity,
    description: 'Reserved when the viewer is the wanted person',
  })
  reporter: PersonRefEntity;

  @ApiProperty()
  place: string;

  @ApiProperty()
  text: string;

  @ApiProperty({ enum: ['pending', 'confirmed', 'discarded'] })
  status: string;

  @ApiPropertyOptional({ type: PersonRefEntity, nullable: true })
  resolvedBy?: PersonRefEntity | null;

  @ApiPropertyOptional({ nullable: true })
  resolution?: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class GobiernoAvisoListEntity {
  @ApiProperty({ type: [GobiernoAvisoEntity] })
  items: GobiernoAvisoEntity[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  pageSize: number;
}

export class GobiernoServicioOfficerEntity {
  @ApiProperty({ type: PersonRefEntity })
  officer: PersonRefEntity;

  @ApiProperty({ description: 'When they entered duty' })
  since: Date;

  @ApiProperty({
    example: true,
    description: 'Seen in game within the last 5 minutes',
  })
  online: boolean;
}

export class GobiernoServicioEntity {
  @ApiProperty({
    example: 3,
    description: 'Officers on duty now (public: the sidebar foot)',
  })
  count: number;

  @ApiPropertyOptional({
    type: [GobiernoServicioOfficerEntity],
    description: 'The roster with online dots; omitted below rank 1',
  })
  officers?: GobiernoServicioOfficerEntity[];
}
