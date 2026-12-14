import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PersonRefEntity } from '../../_shared/entities/person-ref.entity';

export class GobiernoZonaEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'pueblo_mizu' })
  town: string;

  @ApiProperty({ example: 'Distrito Comercial' })
  name: string;

  @ApiProperty({ example: 'comercial' })
  kind: string;

  @ApiPropertyOptional({ nullable: true })
  description?: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class GobiernoParcelaEntity {
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Null when this plot has no gobierno metadata row yet',
  })
  id?: number | null;

  @ApiProperty({ example: 'pueblo_mizu__parcela_1' })
  regionId: string;

  @ApiProperty({ example: 'pueblo_mizu' })
  town: string;

  @ApiProperty({ example: 1 })
  number: number;

  @ApiPropertyOptional({ type: Number, nullable: true })
  zonaId?: number | null;

  @ApiProperty({ example: 'sin_registrar' })
  status: string;

  @ApiPropertyOptional({ type: Number, nullable: true })
  taxAmount?: number | null;

  @ApiPropertyOptional({ nullable: true })
  taxDueAt?: Date | null;

  @ApiPropertyOptional({ nullable: true })
  notes?: string | null;

  @ApiPropertyOptional({ type: PersonRefEntity, nullable: true })
  owner?: PersonRefEntity | null;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'How the current owner got it: the newest history reason. Only on the single-plot read, and only while the plot has an owner',
  })
  acquisition?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'When that history row was written (same conditions)',
  })
  acquiredAt?: Date | null;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'The written reason of the seizure: the newest history reason while the plot is embargada. Only on the single-plot read',
  })
  embargoReason?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    example: 'S-0008',
    description:
      'Public code of the live auction on this plot, if any. Only on the single-plot read',
  })
  liveAuctionCode?: string | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Id of that live auction, for the link. Single-plot read only',
  })
  liveAuctionId?: number | null;

  @ApiPropertyOptional({ nullable: true })
  createdAt?: Date | null;

  @ApiPropertyOptional({ nullable: true })
  updatedAt?: Date | null;
}

export class GobiernoParcelaListEntity {
  @ApiProperty({ type: [GobiernoParcelaEntity] })
  items: GobiernoParcelaEntity[];

  @ApiProperty({ example: 340 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  pageSize: number;
}

export class GobiernoParcelaHistorialEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'pueblo_mizu__parcela_1' })
  regionId: string;

  @ApiProperty({ example: 'pueblo_mizu' })
  town: string;

  @ApiProperty({ example: 1 })
  number: number;

  @ApiPropertyOptional({ type: PersonRefEntity, nullable: true })
  previousOwner?: PersonRefEntity | null;

  @ApiPropertyOptional({ type: PersonRefEntity, nullable: true })
  newOwner?: PersonRefEntity | null;

  @ApiPropertyOptional({ nullable: true })
  reason?: string | null;

  @ApiProperty()
  changedAt: Date;
}

export class GobiernoParcelaHistorialListEntity {
  @ApiProperty({ type: [GobiernoParcelaHistorialEntity] })
  items: GobiernoParcelaHistorialEntity[];

  @ApiProperty({ example: 5 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  pageSize: number;
}

export class GobiernoPujaEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ type: PersonRefEntity })
  bidder: PersonRefEntity;

  @ApiProperty({ example: 5500 })
  amount: number;

  @ApiProperty()
  createdAt: Date;
}

export class GobiernoSubastaEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'SUB-4F2A9C' })
  code: string;

  @ApiProperty({ example: 'pueblo_mizu__parcela_1' })
  regionId: string;

  @ApiProperty({ example: 'pueblo_mizu' })
  town: string;

  @ApiProperty({ example: 1 })
  number: number;

  @ApiProperty({ example: 5000 })
  startBid: number;

  @ApiProperty({ example: 5500 })
  currentBid: number;

  @ApiPropertyOptional({ type: PersonRefEntity, nullable: true })
  bidder?: PersonRefEntity | null;

  @ApiProperty({ example: 3 })
  bids: number;

  @ApiPropertyOptional({ nullable: true })
  reason?: string | null;

  @ApiProperty({ example: 'live' })
  status: string;

  @ApiProperty()
  endsAt: Date;

  @ApiPropertyOptional({ type: Number, nullable: true })
  settledTxId?: number | null;

  @ApiProperty({ type: PersonRefEntity })
  createdBy: PersonRefEntity;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiPropertyOptional({
    type: [GobiernoPujaEntity],
    description: 'Most recent bids for this auction (last 20)',
  })
  recentBids?: GobiernoPujaEntity[];

  @ApiPropertyOptional({
    enum: ['done', 'pending'],
    description:
      "Only on the officer's early close: 'done' when the game took the new owner, 'pending' when it did not and the mod's periodic reconcile will apply it within minutes",
  })
  handover?: 'done' | 'pending';
}

export class GobiernoSubastaListEntity {
  @ApiProperty({ type: [GobiernoSubastaEntity] })
  items: GobiernoSubastaEntity[];

  @ApiProperty({ example: 8 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  pageSize: number;
}

export class SettleSubastaEntity {
  @ApiProperty({ enum: ['closed', 'cancelled'], example: 'closed' })
  status: 'closed' | 'cancelled';

  @ApiProperty({
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    nullable: true,
    type: String,
    description: 'The winner; null when nobody was charged',
  })
  winnerUuid: string | null;

  @ApiProperty({ example: 'pueblo_mizu__parcela_1' })
  regionId: string;

  @ApiProperty({ example: 21000, description: 'What the winner was charged' })
  amount: number;

  @ApiProperty({
    description:
      'The game server should make winnerUuid the owner of regionId now',
  })
  transfer: boolean;

  @ApiProperty({
    description: 'This call only reported a settlement made earlier',
  })
  alreadySettled: boolean;
}
