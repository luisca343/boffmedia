import { ApiProperty } from '@nestjs/swagger';

/** The caller's own unit of a run. */
export class BidkeaEditionMine {
  @ApiProperty({ example: 7, description: 'Its number in the run' })
  number: number;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'ISO instant it was paid; null while the payment is running',
  })
  boughtAt: string | null;
}

/**
 * A numbered run of a catalogue piece (Ediciones). The piece itself comes from the catalogue by
 * slug. The state is derived on the client from these fields; the server judges it again at payment.
 */
export class BidkeaEdition {
  @ApiProperty({ example: 'lapras' }) slug: string;
  @ApiProperty({ example: 'Edición de invierno' }) serie: string;
  @ApiProperty({ example: 50, description: 'How many numbered units exist' })
  tirada: number;
  @ApiProperty({ example: 36, description: 'Units already issued' })
  taken: number;
  @ApiProperty({ description: 'ISO instant the run opens' })
  startsAt: string;
  @ApiProperty({ description: 'ISO instant the run closes' })
  endsAt: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'ISO instant the last unit went; null while any is left',
  })
  soldOutAt: string | null;
  @ApiProperty({
    type: BidkeaEditionMine,
    nullable: true,
    description: "The caller's unit; null when signed out or not bought",
  })
  mine: BidkeaEditionMine | null;
}
