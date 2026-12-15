import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PB_OWNED_ORIGINS } from '@/_db/schema/SmartRotomPullbewear';
import { PB_SLOTS } from '../catalogue';

const SALE_STATES = ['upcoming', 'on', 'ended'] as const;
const LINE_STATUSES = ['ok', 'owned', 'ended', 'unknown', 'invalid'] as const;
const WARDROBE_STATES = ['pending', 'delivered'] as const;

export class PbCollection {
  @ApiProperty({ example: 'personajes' }) id: string;
  @ApiProperty({ example: 'Personajes' }) name: string;
  @ApiProperty({ example: '#d65a8a', description: 'Accent colour' })
  accent: string;
  @ApiProperty({ enum: SALE_STATES, description: 'Computed on read' })
  saleState: string;
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Whole days left while on sale; null when it never closes',
  })
  daysLeft: number | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'ISO instant the sale closes; null when it never closes',
  })
  saleEnd: string | null;
}

export class PbGarment {
  @ApiProperty({ example: 'luffy-torso' }) id: string;
  @ApiProperty({ example: 'personajes' }) collectionId: string;
  @ApiProperty({ enum: PB_SLOTS }) slot: string;
  @ApiProperty() name: string;
  @ApiProperty({ description: 'Source reference (character / series)' })
  ref: string;
  @ApiProperty() description: string;
  @ApiProperty({ example: 240, description: 'List price' }) price: number;
  @ApiProperty({ description: 'Preview asset key' }) asset: string;
}

export class PbSetItem {
  @ApiProperty({ example: 'luffy-torso' }) garmentId: string;
  @ApiProperty({
    example: 140,
    description: 'What this piece costs when buying it completes the set',
  })
  share: number;
}

export class PbSet {
  @ApiProperty({ example: 'luffy' }) id: string;
  @ApiProperty({ example: 'personajes' }) collectionId: string;
  @ApiProperty() name: string;
  @ApiProperty({ description: 'Source reference (character / series)' })
  ref: string;
  @ApiProperty({ description: 'Price of the whole set' }) price: number;
  @ApiProperty({ type: [PbSetItem], description: 'Pieces, in shop order' })
  items: PbSetItem[];
}

export class PbCatalogue {
  @ApiProperty({ type: [PbCollection] }) collections: PbCollection[];
  @ApiProperty({ type: [PbGarment] }) garments: PbGarment[];
  @ApiProperty({ type: [PbSet] }) sets: PbSet[];
}

export class PbQuoteSet {
  @ApiProperty({ example: 'luffy' }) setId: string;
  @ApiProperty({
    description: 'Saved against the list prices (never negative)',
  })
  saved: number;
}

export class PbQuoteLine {
  @ApiProperty({ example: 'luffy-torso' }) garmentId: string;
  @ApiPropertyOptional({
    type: String,
    description: 'Recipient uuid when this line is a gift',
  })
  giftTo?: string;
  @ApiProperty({
    enum: LINE_STATUSES,
    description:
      'invalid = a gift to oneself, to nobody, or of a garment no longer sold',
  })
  status: string;
  @ApiProperty({ description: 'What the line costs now (0 when unknown)' })
  price: number;
  @ApiProperty({ description: 'The list price' }) listPrice: number;
}

export class PbQuote {
  @ApiProperty({ type: [PbQuoteLine] }) lines: PbQuoteLine[];
  @ApiProperty({ description: 'Sum of the lines with status ok' })
  total: number;
  @ApiProperty({
    type: [PbQuoteSet],
    description: 'Sets whose price applies to this basket',
  })
  sets: PbQuoteSet[];
  @ApiProperty({ description: "The caller's main StarBank balance" })
  balance: number;
}

export class PbTicketLine {
  @ApiProperty() garmentId: string;
  @ApiProperty() name: string;
  @ApiProperty({ description: 'Price paid for this garment' })
  pricePaid: number;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Recipient uuid when the line was a gift',
  })
  giftTo: string | null;
  @ApiProperty({ type: String, nullable: true })
  giftToName: string | null;
}

export class PbTicket {
  @ApiProperty({ description: 'The StarBank transaction id' })
  ticketNumber: number;
  @ApiProperty({ type: [PbTicketLine] }) lines: PbTicketLine[];
  @ApiProperty() total: number;
  @ApiProperty({
    type: [PbQuoteSet],
    description: 'Sets whose price was applied to this purchase',
  })
  sets: PbQuoteSet[];
  @ApiProperty({ description: 'Main balance after the purchase' })
  balanceAfter: number;
  @ApiProperty({
    description:
      'True when this is the stored result of an earlier call with the same basketKey',
  })
  replayed: boolean;
}

export class PbWardrobeItem {
  @ApiProperty({ example: 'luffy-torso' }) garmentId: string;
  @ApiProperty({ enum: PB_OWNED_ORIGINS }) origin: string;
  @ApiProperty({ description: 'ISO instant of the purchase' })
  createdAt: string;
  @ApiProperty() pricePaid: number;
  @ApiProperty({ type: Number, nullable: true }) inventoryId: number | null;
  @ApiProperty({
    enum: WARDROBE_STATES,
    description:
      'pending = waiting to be collected in the game; delivered = already collected',
  })
  state: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'ISO instant it was collected',
  })
  deliveredAt: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Who gave it, when origin is regalo',
  })
  giverName: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: "The giver's note, at most 80 characters",
  })
  note: string | null;
}

export class PbSavedItem {
  @ApiProperty({ example: 'luffy-torso' }) garmentId: string;
  @ApiProperty({ description: 'ISO instant it was saved' }) savedAt: string;
}
