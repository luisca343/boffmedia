import { ApiProperty } from '@nestjs/swagger';
import { PersonRefEntity } from '../../_shared/entities/person-ref.entity';

export class GobiernoNotaEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'denuncia' })
  caseKind: string;

  @ApiProperty({ example: 12 })
  caseId: number;

  @ApiProperty({ type: PersonRefEntity })
  author: PersonRefEntity;

  @ApiProperty({
    example: true,
    description:
      "True when the author is the case's citizen (information added), false for an officer's diligencia",
  })
  byCitizen: boolean;

  @ApiProperty()
  text: string;

  @ApiProperty()
  createdAt: Date;
}
