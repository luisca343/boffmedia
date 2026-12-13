import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PersonRefEntity } from '../../_shared/entities/person-ref.entity';

export class GobiernoConsultaOptionEntity {
  @ApiProperty({ example: 0 })
  index: number;

  @ApiProperty({ example: 'Sí' })
  label: string;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description:
      'Votes for this option. Null while results are withheld (caller has not voted, consulta open, caller below rank 1)',
  })
  votes: number | null;
}

export class GobiernoConsultaEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'CON-4F2A9C4B' })
  code: string;

  @ApiProperty()
  question: string;

  @ApiProperty()
  context: string;

  @ApiProperty({
    enum: ['open', 'closed'],
    description: 'Derived: closed early by the Alcalde or past its close time',
  })
  status: 'open' | 'closed';

  @ApiProperty({ description: 'Close time' })
  expiresAt: Date;

  @ApiProperty({ type: PersonRefEntity })
  createdBy: PersonRefEntity;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty({ type: [GobiernoConsultaOptionEntity] })
  options: GobiernoConsultaOptionEntity[];

  @ApiProperty({
    description:
      'True when per-option counts are included: the caller voted, the consulta is closed, or the caller is staff',
  })
  resultsVisible: boolean;

  @ApiPropertyOptional({ type: Number, nullable: true })
  totalVotes: number | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: "The caller's own choice; never anyone else's",
  })
  myVote: number | null;
}
