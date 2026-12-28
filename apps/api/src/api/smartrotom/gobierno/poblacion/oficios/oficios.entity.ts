import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PersonRefEntity } from '../../_shared/entities/person-ref.entity';
import { OFICIOS, type OficioId } from './oficios.constants';

export class OficioHolderEntity {
  @ApiProperty({ example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4' })
  uuid: string;

  @ApiPropertyOptional({ example: 'TrainerAsh', nullable: true })
  username: string | null;

  @ApiProperty()
  since: Date;

  @ApiPropertyOptional({
    type: PersonRefEntity,
    nullable: true,
    description:
      'Who gave it — null when it was already set on the game server the first time the lists were compared',
  })
  grantedBy: PersonRefEntity | null;

  @ApiProperty({ description: 'Whether the game server already has it' })
  applied: boolean;
}

export class OficioEntity {
  @ApiProperty({ enum: OFICIOS })
  id: OficioId;

  @ApiProperty({ type: [OficioHolderEntity] })
  holders: OficioHolderEntity[];

  @ApiProperty({
    example: 0,
    description: 'Changes the game server has not applied yet, removals too',
  })
  pending: number;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'Last time the game server compared its list with this one — null if it never has',
  })
  checkedAt: Date | null;
}

export class OficioMembersEntity {
  @ApiProperty({ enum: OFICIOS })
  id: OficioId;

  @ApiProperty({
    type: [String],
    description: 'Everyone who must be in the group',
  })
  uuids: string[];
}

export class SyncOficiosEntity {
  @ApiProperty({ type: [OficioMembersEntity] })
  oficios: OficioMembersEntity[];
}
