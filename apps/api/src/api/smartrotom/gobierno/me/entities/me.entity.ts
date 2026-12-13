import {
  ApiProperty,
  ApiPropertyOptional,
  getSchemaPath,
} from '@nestjs/swagger';

export class GobiernoMeActionEntity {
  @ApiProperty({ example: true })
  ok: boolean;

  // Present when `ok` is false: the reason the UI shows on the locked control.
  @ApiPropertyOptional()
  why?: string;
}

export class GobiernoMeEntity {
  // The caller's Minecraft uuid; null when the account has no linked Minecraft identity.
  @ApiProperty({ type: String, nullable: true })
  uuid: string | null;

  @ApiProperty({ type: String, nullable: true })
  username: string | null;

  @ApiProperty({ minimum: 0, maximum: 3, example: 0 })
  rank: number;

  @ApiProperty()
  isAdmin: boolean;

  // Starbank main-account balance; 0 without a linked identity or account.
  @ApiProperty({ example: 1500 })
  balance: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: {
      $ref: getSchemaPath(GobiernoMeActionEntity),
    },
    description: 'One entry per rank-table action key',
  })
  actions: Record<string, GobiernoMeActionEntity>;
}

export class GobiernoTramiteMultaEntity {
  @ApiProperty()
  id: number;

  @ApiProperty({ example: 'MUL-4F2A9C' })
  code: string;

  @ApiProperty({ example: 500 })
  amount: number;

  @ApiProperty({ example: 'pending' })
  status: string;

  @ApiProperty()
  reason: string;

  @ApiProperty()
  createdAt: Date;

  @ApiPropertyOptional({ type: Date, nullable: true })
  paidAt?: Date | null;

  @ApiPropertyOptional({ type: Date, nullable: true })
  expiresAt?: Date | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '2.3',
    description:
      'Normativa article number the fine cites (null on older fines)',
  })
  article?: string | null;

  @ApiProperty({
    description: 'Derived: unpaid, past its due date and not appealed',
  })
  overdue: boolean;

  @ApiProperty()
  canAppeal: boolean;

  // Why the fine cannot be appealed, when `canAppeal` is false.
  @ApiPropertyOptional()
  appealWhy?: string;

  @ApiPropertyOptional({ type: Number, nullable: true })
  appealId?: number | null;
}

export class GobiernoTramiteDenunciaEntity {
  @ApiProperty()
  id: number;

  @ApiProperty({ example: 'DEN-4F2A9C' })
  code: string;

  @ApiProperty()
  status: string;

  @ApiProperty()
  category: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  town?: string | null;

  @ApiProperty()
  description: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  resolution?: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiPropertyOptional({ type: Date, nullable: true })
  resolvedAt?: Date | null;
}

export class GobiernoTramiteApelacionEntity {
  @ApiProperty()
  id: number;

  @ApiProperty({ example: 'APE-4F2A9C' })
  code: string;

  @ApiProperty()
  multaId: number;

  @ApiProperty()
  multaCode: string;

  @ApiProperty()
  status: string;

  @ApiProperty()
  grounds: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  decision?: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiPropertyOptional({ type: Date, nullable: true })
  resolvedAt?: Date | null;
}

export class GobiernoTramiteAvisoEntity {
  @ApiProperty()
  id: number;

  @ApiProperty({ example: 'V-0001' })
  code: string;

  @ApiProperty({ example: 'BUS-4F2A9C' })
  buscadoCode: string;

  @ApiProperty()
  place: string;

  @ApiProperty()
  text: string;

  @ApiProperty({ enum: ['pending', 'confirmed', 'discarded'] })
  status: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  resolution?: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiPropertyOptional({ type: Date, nullable: true })
  resolvedAt?: Date | null;
}

export class GobiernoTramitesEntity {
  @ApiProperty({ type: [GobiernoTramiteMultaEntity] })
  multas: GobiernoTramiteMultaEntity[];

  @ApiProperty({ type: [GobiernoTramiteDenunciaEntity] })
  denuncias: GobiernoTramiteDenunciaEntity[];

  @ApiProperty({ type: [GobiernoTramiteApelacionEntity] })
  apelaciones: GobiernoTramiteApelacionEntity[];

  @ApiProperty({ type: [GobiernoTramiteAvisoEntity] })
  avisos: GobiernoTramiteAvisoEntity[];
}
