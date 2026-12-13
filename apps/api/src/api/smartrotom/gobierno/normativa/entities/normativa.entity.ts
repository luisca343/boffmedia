import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GobiernoArticuloEntity {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 4 })
  titleNumber: number;

  @ApiProperty({ example: 'De las multas' })
  titleName: string;

  @ApiProperty({ example: '4.1' })
  number: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  text: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: '500 ₽' })
  sanction?: string | null;

  @ApiProperty()
  updatedAt: Date;
}

export class GobiernoTituloEntity {
  @ApiProperty({ example: 4 })
  number: number;

  @ApiProperty({ example: 'De las multas' })
  name: string;

  @ApiProperty({ type: [GobiernoArticuloEntity] })
  articles: GobiernoArticuloEntity[];
}

export class GobiernoNormativaEntity {
  @ApiProperty({ type: [GobiernoTituloEntity] })
  titles: GobiernoTituloEntity[];

  @ApiProperty({ example: 13, description: 'Articles in force, all titles' })
  articleCount: number;
}
