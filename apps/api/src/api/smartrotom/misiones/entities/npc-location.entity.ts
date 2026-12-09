import { ApiProperty } from '@nestjs/swagger';

/** An NPC that speaks a dialog. The only place a giver's skin and coordinates exist. */
export class NpcLocationEntity {
  @ApiProperty({ description: 'NPC display name', example: 'Profesor Roble' })
  name: string;

  @ApiProperty({ description: 'Dialog this NPC speaks', example: 10 })
  dialogId: number;

  @ApiProperty({ description: 'Skin identifier of the NPC', example: 'oak' })
  skin: string;

  @ApiProperty({ description: 'World X coordinate', example: 120.5 })
  x: number;

  @ApiProperty({ description: 'World Y coordinate', example: 64 })
  y: number;

  @ApiProperty({ description: 'World Z coordinate', example: -45.5 })
  z: number;

  @ApiProperty({ description: 'World name', example: 'minecraft:overworld' })
  world: string;

  @ApiProperty({ description: 'Entity UUID of the NPC', example: 'b1a2c3d4' })
  uuid: string;
}
