import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import { BaseRepository } from '@api/_utils/repositories/base-repository.interface';
import { ArcadeInventoryItem } from '../../entities/arcade-inventory.entity';
import { CreateInventoryItemDto } from '../../dto/create-inventory-item.dto';
import { UpdateInventoryItemDto } from '../../dto/update-inventory-item.dto';

/** An inventory row plus when a caja delivery spent it (null = delivered before it was recorded). */
export type DeliveredInventoryItem = ArcadeInventoryItem & {
  deliveredAt: Date | null;
};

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
  /** Fully spent rows of one player, newest delivery first; legacy NULL dates last. */
  findDelivered(
    uuid: string,
    opts: { page: number; limit: number; excludeItemIds: string[] },
  ): Promise<{ rows: DeliveredInventoryItem[]; total: number }>;
  updateItemQuantity(
    uuid: string,
    itemId: string,
    quantity: number,
  ): Promise<any>;
  removeItem(uuid: string, itemId: string): Promise<boolean>;
  consumeItem(uuid: string, itemId: string, quantity: number): Promise<any>;
  /**
   * Open one box atomically: spend one unit (stock summed across rows), insert the rolled
   * `grant`, read it back. A failure anywhere keeps the box; no stock is a generic 409.
   */
  openBox(
    uuid: string,
    boxId: string,
    grant: CreateInventoryItemDto,
  ): Promise<{ remaining: number; item: ArcadeInventoryItem }>;
  getTotalItems(uuid: string): Promise<number>;
  getItemsByType(uuid: string, type: string): Promise<any[]>;
  getItemsByRarity(uuid: string, rarity: string): Promise<any[]>;
}
