import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import { BaseRepository } from '@api/_utils/repositories/base-repository.interface';
import { ArcadeInventoryItem } from '../../entities/arcade-inventory.entity';
import { CreateInventoryItemDto } from '../../dto/create-inventory-item.dto';
import { UpdateInventoryItemDto } from '../../dto/update-inventory-item.dto';

export interface IArcadeInventoryRepository extends BaseRepository<
  ArcadeInventoryItem,
  CreateInventoryItemDto,
  UpdateInventoryItemDto
> {
  findUserInventory(uuid: string): Promise<ArcadeInventoryItem[]>;
  findUserItem(uuid: string, itemId: string): Promise<any | null>;
  addItem(inventoryData: CreateInventoryItemDto): Promise<{ insertId: number }>;
  /** Insert and read the row back, both through `tx` when one is given. */
  addItemReturning(
    inventoryData: CreateInventoryItemDto,
    tx?: DrizzleTx,
  ): Promise<ArcadeInventoryItem | null>;
  updateItemQuantity(
    uuid: string,
    itemId: string,
    quantity: number,
  ): Promise<any>;
  removeItem(uuid: string, itemId: string): Promise<boolean>;
  consumeItem(uuid: string, itemId: string, quantity: number): Promise<any>;
  getTotalItems(uuid: string): Promise<number>;
  getItemsByType(uuid: string, type: string): Promise<any[]>;
  getItemsByRarity(uuid: string, rarity: string): Promise<any[]>;
}
