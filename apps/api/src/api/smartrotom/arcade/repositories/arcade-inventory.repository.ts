import {
  Injectable,
  Inject,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import {
  eq,
  and,
  asc,
  desc,
  gt,
  inArray,
  ne,
  notInArray,
  sql,
} from 'drizzle-orm';
import { retryDeadlocks } from '@api/_utils/drizzle/retry-deadlocks';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import { BaseRepositoryImpl } from '@api/_utils/repositories/base-repository';
import {
  DeliveredInventoryItem,
  IArcadeInventoryRepository,
} from './interfaces/arcade-inventory.repository.interface';
import { CreateInventoryItemDto } from '../dto/create-inventory-item.dto';
import { UpdateInventoryItemDto } from '../dto/update-inventory-item.dto';
import {
  ArcadeInventoryItem,
  ItemRarity,
} from '../entities/arcade-inventory.entity';
import { Logger } from 'nestjs-pino';
import { RotomInventoryItem, rotomInventory } from '@/_db/schema/SmartRotom';

@Injectable()
export class ArcadeInventoryRepository
  extends BaseRepositoryImpl<
    ArcadeInventoryItem,
    CreateInventoryItemDto,
    UpdateInventoryItemDto
  >
  implements IArcadeInventoryRepository
{
  constructor(
    private readonly logger: Logger,
    @Inject(DRIZZLE) db: MySql2Database<Record<string, never>>,
  ) {
    super(db, rotomInventory);
  }

  // Keep old Arcade inventories, including rows with no source. Mission
  // parcels are only handed over through the two-phase Caja flow.
  private outsideMissions() {
    return sql`NOT (${rotomInventory.sourceType} <=> 'misiones')`;
  }

  async create(data: CreateInventoryItemDto): Promise<ArcadeInventoryItem> {
    const result = await this.db.insert(rotomInventory).values({
      uuid: data.uuid,
      itemId: data.itemId,
      itemData: data.itemData,
      itemType: data.itemType,
      amount: data.amount || 1,
      rarity: data.rarity || 'common',
      sourceType: data.sourceType,
      used: data.used || 0,
    } as RotomInventoryItem);
    return this.findById(result[0].insertId) as Promise<ArcadeInventoryItem>;
  }

  async update(
    id: number,
    data: UpdateInventoryItemDto,
  ): Promise<ArcadeInventoryItem> {
    const updateData: Partial<RotomInventoryItem> = {};
    if (data.itemId) updateData.itemId = data.itemId;
    if (data.itemData !== undefined) updateData.itemData = data.itemData;
    if (data.itemType) updateData.itemType = data.itemType;
    if (data.amount) updateData.amount = data.amount;
    if (data.rarity) updateData.rarity = data.rarity;
    if (data.sourceType) updateData.sourceType = data.sourceType;
    if (typeof data.used !== 'undefined') updateData.used = data.used;

    await this.db
      .update(rotomInventory)
      .set(updateData)
      .where(and(this.outsideMissions(), eq(rotomInventory.id, id)));
    return this.findById(id) as Promise<ArcadeInventoryItem>;
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.db
      .delete(rotomInventory)
      .where(and(this.outsideMissions(), eq(rotomInventory.id, id)));
    return result[0].affectedRows > 0;
  }

  async findUserInventory(uuid: string): Promise<ArcadeInventoryItem[]> {
    return this.db
      .select()
      .from(rotomInventory)
      .where(
        and(this.outsideMissions(), eq(rotomInventory.uuid, uuid)),
      ) as unknown as ArcadeInventoryItem[];
  }

  async findUserItem(
    uuid: string,
    itemId: string,
  ): Promise<ArcadeInventoryItem | null> {
    const result = await this.db
      .select()
      .from(rotomInventory)
      .where(
        and(
          this.outsideMissions(),
          eq(rotomInventory.uuid, uuid),
          eq(rotomInventory.itemId, itemId),
        ),
      )
      .limit(1);
    return (result[0] || null) as unknown as ArcadeInventoryItem | null;
  }

  async addItem(
    inventoryData: CreateInventoryItemDto,
  ): Promise<{ insertId: number }> {
    const result = await this.db.insert(rotomInventory).values({
      uuid: inventoryData.uuid,
      itemId: inventoryData.itemId,
      itemData: inventoryData.itemData,
      itemType: inventoryData.itemType,
      amount: inventoryData.amount || 1,
      rarity: inventoryData.rarity || 'common',
      sourceType: inventoryData.sourceType,
      used: inventoryData.used || 0,
    } as RotomInventoryItem);
    return { insertId: result[0].insertId };
  }

  /**
   * Inserts a row and returns it. With `tx` both the insert and the read-back go through the
   * caller's transaction (a pool read would not see the uncommitted row); without it this is
   * `addItem` plus a read by id.
   */
  async addItemReturning(
    inventoryData: CreateInventoryItemDto,
    tx?: DrizzleTx,
  ): Promise<ArcadeInventoryItem | null> {
    const executor = tx ?? this.db;
    const result = await executor.insert(rotomInventory).values({
      uuid: inventoryData.uuid,
      itemId: inventoryData.itemId,
      itemData: inventoryData.itemData,
      itemType: inventoryData.itemType,
      amount: inventoryData.amount || 1,
      rarity: inventoryData.rarity || 'common',
      sourceType: inventoryData.sourceType,
      used: inventoryData.used || 0,
    } as RotomInventoryItem);
    const [row] = await executor
      .select()
      .from(rotomInventory)
      .where(eq(rotomInventory.id, result[0].insertId))
      .limit(1);
    return (row ?? null) as unknown as ArcadeInventoryItem | null;
  }

  /**
   * Rows a caja delivery has fully spent, newest delivery first. Rows delivered before
   * `delivered_at` existed carry NULL: they sort after every dated row (then by creation, newest
   * first, id as the tiebreak) and are never given an invented date. Boxes are not deliveries.
   */
  async findDelivered(
    uuid: string,
    opts: { page: number; limit: number; excludeItemIds: string[] },
  ): Promise<{ rows: DeliveredInventoryItem[]; total: number }> {
    const where = and(
      eq(rotomInventory.uuid, uuid),
      inArray(rotomInventory.sourceType, ['arcade', 'daily_reward']),
      ne(rotomInventory.itemType, 'box'),
      opts.excludeItemIds.length > 0
        ? notInArray(rotomInventory.itemId, opts.excludeItemIds)
        : undefined,
      sql`${rotomInventory.used} >= COALESCE(${rotomInventory.amount}, 1)`,
    );

    const rows = await this.db
      .select()
      .from(rotomInventory)
      .where(where)
      .orderBy(
        sql`${rotomInventory.deliveredAt} IS NULL`,
        desc(rotomInventory.deliveredAt),
        desc(rotomInventory.createdAt),
        desc(rotomInventory.id),
      )
      .limit(opts.limit)
      .offset((opts.page - 1) * opts.limit);

    const [{ total }] = await this.db
      .select({ total: sql<number>`COUNT(*)` })
      .from(rotomInventory)
      .where(where);

    return {
      rows: rows as unknown as DeliveredInventoryItem[],
      total: Number(total),
    };
  }

  async updateItemQuantity(
    uuid: string,
    itemId: string,
    amount: number,
  ): Promise<ArcadeInventoryItem> {
    await this.db
      .update(rotomInventory)
      .set({ amount } as RotomInventoryItem)
      .where(
        and(
          this.outsideMissions(),
          eq(rotomInventory.uuid, uuid),
          eq(rotomInventory.itemId, itemId),
        ),
      );
    return this.findUserItem(uuid, itemId) as Promise<ArcadeInventoryItem>;
  }

  async removeItem(uuid: string, itemId: string): Promise<boolean> {
    const result = await this.db
      .delete(rotomInventory)
      .where(
        and(
          this.outsideMissions(),
          eq(rotomInventory.uuid, uuid),
          eq(rotomInventory.itemId, itemId),
        ),
      );
    return result[0].affectedRows > 0;
  }

  async consumeItem(
    uuid: string,
    itemId: string,
    amount: number,
  ): Promise<ArcadeInventoryItem> {
    this.logger.log(`Consuming ${amount} of ${itemId} for ${uuid}`);

    return await this.db.transaction(async (tx) => {
      const outcome = await this.consumeWithin(tx, uuid, itemId, amount);
      if (!outcome.ok) {
        if (outcome.available === 0) {
          throw new NotFoundException(
            'Item not found or no available quantity',
          );
        }
        throw new ConflictException(
          `Insufficient quantity. Available: ${outcome.available}, Requested: ${amount}`,
        );
      }
      return outcome.row;
    });
  }

  /**
   * Opens one box in a single transaction: spend one unit of `boxId` (stock summed across all
   * unspent rows, locked FOR UPDATE), insert the already-rolled `grant` and read it back. Any
   * throw rolls the spend back, so the box is never lost. With no stock the answer is a generic
   * 409. `grant` is plain data and the roll happens before this call, so a deadlock retry
   * re-runs the same transaction safely.
   */
  async openBox(
    uuid: string,
    boxId: string,
    grant: CreateInventoryItemDto,
  ): Promise<{ remaining: number; item: ArcadeInventoryItem }> {
    return retryDeadlocks(() =>
      this.db.transaction(async (tx) => {
        const outcome = await this.consumeWithin(tx, uuid, boxId, 1);
        if (!outcome.ok) {
          throw new ConflictException('No boxes available');
        }
        const item = await this.addItemReturning(grant, tx);
        if (!item) {
          throw new Error('Rolled item could not be read back after insert');
        }
        return { remaining: outcome.row.remainingAmount, item };
      }),
    );
  }

  /**
   * The spend, on the caller's transaction. FOR UPDATE holds every unspent row of the item for
   * the whole spend: without it two concurrent claims both read used=0, both write the same
   * total, and both deliver. Rows are consumed in (used, id) order; the `used = ?` guard on each
   * update is the optimistic check. Not enough stock is reported as `{ ok: false, available }`
   * so each caller picks its own error.
   */
  private async consumeWithin(
    tx: DrizzleTx,
    uuid: string,
    itemId: string,
    amount: number,
  ): Promise<
    | { ok: true; row: ArcadeInventoryItem & { remainingAmount: number } }
    | { ok: false; available: number }
  > {
    const items = await tx
      .select()
      .from(rotomInventory)
      .where(
        and(
          this.outsideMissions(),
          eq(rotomInventory.uuid, uuid),
          eq(rotomInventory.itemId, itemId),
          gt(rotomInventory.amount, rotomInventory.used),
        ),
      )
      .orderBy(asc(rotomInventory.used), asc(rotomInventory.id))
      .for('update');

    this.logger.log(`Found items for consumption:`, items);

    const totalAvailable = items.reduce(
      (total, item) => total + ((item.amount ?? 0) - (item.used ?? 0)),
      0,
    );

    if (!items.length || totalAvailable < amount) {
      return { ok: false, available: totalAvailable };
    }

    let remainingToConsume = amount;
    let lastUpdatedId: number | null = null;

    for (const item of items) {
      if (remainingToConsume <= 0) break;

      const availableInThisItem = (item.amount ?? 0) - (item.used ?? 0);
      const toConsumeFromThisItem = Math.min(
        remainingToConsume,
        availableInThisItem,
      );

      if (toConsumeFromThisItem > 0) {
        const newUsedCount = (item.used ?? 0) + toConsumeFromThisItem;

        this.logger.log(
          `Updating item ${item.id}: used from ${item.used ?? 0} to ${newUsedCount}`,
        );

        const [res] = await tx
          .update(rotomInventory)
          .set({ used: newUsedCount } as RotomInventoryItem)
          .where(
            and(
              eq(rotomInventory.id, item.id),
              eq(rotomInventory.used, item.used ?? 0),
            ),
          );

        if (res.affectedRows !== 1) {
          throw new ConflictException(
            'Inventory changed during the claim, please retry',
          );
        }

        lastUpdatedId = item.id;
        remainingToConsume -= toConsumeFromThisItem;
      }
    }

    if (lastUpdatedId === null) {
      throw new ConflictException('Failed to update any items');
    }

    const updatedItems = await tx
      .select()
      .from(rotomInventory)
      .where(
        and(
          this.outsideMissions(),
          eq(rotomInventory.uuid, uuid),
          eq(rotomInventory.itemId, itemId),
        ),
      );

    const totalRemaining = updatedItems.reduce(
      (total, item) => total + ((item.amount ?? 0) - (item.used ?? 0)),
      0,
    );

    this.logger.log(`Consumption complete. Total remaining: ${totalRemaining}`);

    return {
      ok: true,
      row: {
        ...updatedItems.find((i) => i.id === lastUpdatedId),
        remainingAmount: totalRemaining,
      } as unknown as ArcadeInventoryItem & { remainingAmount: number },
    };
  }

  async getTotalItems(uuid: string): Promise<number> {
    const items = await this.findUserInventory(uuid);
    return items.reduce(
      (total, item) => total + ((item as ArcadeInventoryItem).amount || 0),
      0,
    );
  }

  async getItemsByType(
    uuid: string,
    type: string,
  ): Promise<ArcadeInventoryItem[]> {
    return this.db
      .select()
      .from(rotomInventory)
      .where(
        and(
          this.outsideMissions(),
          eq(rotomInventory.uuid, uuid),
          eq(rotomInventory.itemType, type),
        ),
      ) as unknown as ArcadeInventoryItem[];
  }

  async getItemsByRarity(
    uuid: string,
    rarity: ItemRarity,
  ): Promise<ArcadeInventoryItem[]> {
    return this.db
      .select()
      .from(rotomInventory)
      .where(
        and(
          this.outsideMissions(),
          eq(rotomInventory.uuid, uuid),
          eq(rotomInventory.rarity, rarity),
        ),
      ) as unknown as ArcadeInventoryItem[];
  }
}
