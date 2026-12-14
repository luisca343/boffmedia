import { ApiProperty } from '@nestjs/swagger';
import { BidkeaPiece } from './bidkea-responses.dto';

/** A piece on the caller's Guardados list, with today's price. */
export class BidkeaSavedPiece extends BidkeaPiece {
  @ApiProperty({
    description:
      'False when the piece was taken off sale after it was saved: shown dimmed, cannot be bought',
  })
  active: boolean;
  @ApiProperty({ description: 'ISO instant the player saved it' })
  savedAt: string;
}
