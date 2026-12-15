import { ApiProperty } from '@nestjs/swagger';
import { BIDKEA_ROOMS, BIDKEA_SKIN_TYPES } from '@/_db/schema/SmartRotomBidkea';

export class BidkeaPieceSize {
  @ApiProperty({ example: 3, description: 'Width in blocks' }) w: number;
  @ApiProperty({ example: 3, description: 'Height in blocks' }) h: number;
  @ApiProperty({ example: 3, description: 'Depth in blocks' }) d: number;
}

export class BidkeaPiece {
  @ApiProperty({ example: 'piano' }) slug: string;
  @ApiProperty({ example: 'Piano de cola' }) name: string;
  @ApiProperty() description: string;
  @ApiProperty({ enum: BIDKEA_ROOMS }) room: string;
  @ApiProperty({ example: 1200, description: 'Price in StarBank coins' })
  price: number;
  @ApiProperty({ type: BidkeaPieceSize }) size: BidkeaPieceSize;
  @ApiProperty({ example: 'BK-001', description: 'Article code' })
  code: string;
  @ApiProperty({ description: 'Catalogue order, ascending' })
  order: number;
  @ApiProperty({
    enum: BIDKEA_SKIN_TYPES,
    description: 'Single block or multi-block skin',
  })
  skinType: string;
}

export class BidkeaCheckoutLine {
  @ApiProperty() slug: string;
  @ApiProperty() name: string;
  @ApiProperty() qty: number;
  @ApiProperty({ description: 'Price paid per unit' }) unitPrice: number;
}

export class BidkeaCheckoutResult {
  @ApiProperty({ example: 'BK-7KQ2M9XD', description: 'Order number' })
  orderCode: string;
  @ApiProperty({ type: [BidkeaCheckoutLine] }) lines: BidkeaCheckoutLine[];
  @ApiProperty() total: number;
  @ApiProperty({ description: 'The caller StarBank main balance afterwards' })
  balanceAfter: number;
  @ApiProperty({
    description:
      'True when this answer is the stored result of an earlier call with the same key',
  })
  replayed: boolean;
}

/** A paid line to collect in game (pending) or already collected (delivered). */
export class BidkeaPickupLine {
  @ApiProperty() orderCode: string;
  @ApiProperty() slug: string;
  @ApiProperty() name: string;
  @ApiProperty() qty: number;
  @ApiProperty({ type: String, nullable: true, description: 'ISO instant' })
  paidAt: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'ISO instant; null until the game delivers it',
  })
  deliveredAt: string | null;
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'The unit number when the line is a numbered edition',
  })
  editionNumber: number | null;
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'The run size when the line is a numbered edition',
  })
  tirada: number | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'A gift to the caller: the name of the player who sent it',
  })
  fromName: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: "A gift to the caller: the sender's note",
  })
  note: string | null;
}

/** A gift the caller paid for another player. */
export class BidkeaSentGift {
  @ApiProperty() orderCode: string;
  @ApiProperty() slug: string;
  @ApiProperty() name: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: "The recipient's name (null if the player no longer exists)",
  })
  toName: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'ISO instant' })
  paidAt: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'ISO instant the recipient collected it; null while waiting',
  })
  deliveredAt: string | null;
}

export class BidkeaOrders {
  @ApiProperty({ type: [BidkeaPickupLine], description: 'Paid, not collected' })
  pending: BidkeaPickupLine[];
  @ApiProperty({
    type: [BidkeaPickupLine],
    description: 'The last 20 collected, newest first',
  })
  delivered: BidkeaPickupLine[];
  @ApiProperty({
    type: [BidkeaSentGift],
    description: 'The last 20 gifts the caller sent, newest first',
  })
  sent: BidkeaSentGift[];
}
