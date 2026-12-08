import { ApiProperty } from '@nestjs/swagger';
import type { ItemRarity } from './arcade-inventory.entity';

/** One item the game has already handed to the player. */
export class ArcadeDeliveryItem {
  @ApiProperty({ example: 1, description: 'Inventory row id' })
  id: number;

  @ApiProperty({ example: 'pixelmon:master_ball', description: 'Item ID' })
  itemId: string;

  @ApiProperty({ example: 'lootbox_item', description: 'Item type' })
  itemType: string;

  @ApiProperty({
    example: 'Pikachu lvl:25 shiny',
    description: 'Item data (used for Pokemon specs)',
    nullable: true,
    type: String,
  })
  itemData: string | null;

  @ApiProperty({ example: 1, description: 'Amount delivered' })
  amount: number;

  @ApiProperty({
    example: 'rare',
    enum: ['common', 'uncommon', 'rare', 'epic', 'legendary'],
  })
  rarity: ItemRarity;

  @ApiProperty({
    example: 'arcade',
    description: 'Where the item came from',
    nullable: true,
    type: String,
  })
  sourceType: string | null;

  @ApiProperty({
    example: '2026-12-08T10:15:00.000Z',
    description:
      'When the game delivered it (ISO 8601). Null for rows delivered before the date was recorded.',
    nullable: true,
    type: String,
  })
  deliveredAt: string | null;
}

export class ArcadeDeliveriesResponse {
  @ApiProperty({
    type: [ArcadeDeliveryItem],
    description: 'This page, newest delivery first',
  })
  items: ArcadeDeliveryItem[];

  @ApiProperty({ example: 42, description: 'Total deliveries across pages' })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  limit: number;
}
