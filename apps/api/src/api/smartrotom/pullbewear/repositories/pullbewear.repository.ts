import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, or, sql } from 'drizzle-orm';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import { retryDeadlocks } from '@api/_utils/drizzle/retry-deadlocks';
import { rotomInventory, rotomUsers } from '@/_db/schema/SmartRotom';
import { rotomPbOwned, rotomPbSaved } from '@/_db/schema/SmartRotomPullbewear';
import {
  IPullbewearRepository,
  OrderRow,
  OwnedRow,
  PurchaseInput,
  PurchaseResult,
  SavedRow,
  WardrobeRow,
} from './interfaces/pullbewear.repository.interface';

/** Thrown inside the transaction when the charge turned out to be a replay: forces the rollback. */
class Replayed extends Error {
  constructor(readonly txId: number) {
    super('Pull&Bewear charge replayed');
  }
}

/**
 * Ownership of garments, and the one atomic purchase. It owns `db.transaction`: no service may
 * inject the connection (check-layering).
 */
@Injectable()
export class PullbewearRepository implements IPullbewearRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  async findWardrobe(uuid: string): Promise<WardrobeRow[]> {
    return this.db
      .select({
        garmentId: rotomPbOwned.garmentId,
        origin: rotomPbOwned.origin,
        giverUuid: rotomPbOwned.giverUuid,
        giverName: rotomUsers.username,
        note: rotomPbOwned.note,
        pricePaid: rotomPbOwned.pricePaid,
        txId: rotomPbOwned.txId,
        inventoryId: rotomPbOwned.inventoryId,
        createdAt: rotomPbOwned.createdAt,
        amount: rotomInventory.amount,
        used: rotomInventory.used,
        deliveredAt: rotomInventory.deliveredAt,
      })
      .from(rotomPbOwned)
      .leftJoin(rotomInventory, eq(rotomPbOwned.inventoryId, rotomInventory.id))
      .leftJoin(rotomUsers, eq(rotomPbOwned.giverUuid, rotomUsers.uuid))
      .where(eq(rotomPbOwned.uuid, uuid))
      .orderBy(sql`${rotomPbOwned.createdAt} desc`, rotomPbOwned.garmentId);
  }

  async listSaved(uuid: string): Promise<SavedRow[]> {
    return this.db
      .select({
        garmentId: rotomPbSaved.garmentId,
        createdAt: rotomPbSaved.createdAt,
      })
      .from(rotomPbSaved)
      .where(eq(rotomPbSaved.uuid, uuid))
      .orderBy(sql`${rotomPbSaved.createdAt} desc`, rotomPbSaved.garmentId);
  }

  async save(uuid: string, garmentId: string): Promise<void> {
    await this.db
      .insert(rotomPbSaved)
      .values({ uuid, garmentId })
      // Already saved: a no-op update keeps the row and its first `created_at`.
      .onDuplicateKeyUpdate({ set: { uuid: sql`${rotomPbSaved.uuid}` } });
  }

  async unsave(uuid: string, garmentId: string): Promise<void> {
    await this.db
      .delete(rotomPbSaved)
      .where(
        and(eq(rotomPbSaved.uuid, uuid), eq(rotomPbSaved.garmentId, garmentId)),
      );
  }

  async userExists(uuid: string): Promise<boolean> {
    const rows = await this.db
      .select({ uuid: rotomUsers.uuid })
      .from(rotomUsers)
      .where(eq(rotomUsers.uuid, uuid))
      .limit(1);
    return rows.length > 0;
  }

  async usernamesOf(uuids: string[]): Promise<Map<string, string>> {
    if (uuids.length === 0) return new Map();
    const rows = await this.db
      .select({ uuid: rotomUsers.uuid, name: rotomUsers.username })
      .from(rotomUsers)
      .where(inArray(rotomUsers.uuid, uuids));
    return new Map(rows.map((r) => [r.uuid, r.name]));
  }

  async ownedAmong(pairs: OwnedRow[]): Promise<OwnedRow[]> {
    if (pairs.length === 0) return [];
    return this.db
      .select({ uuid: rotomPbOwned.uuid, garmentId: rotomPbOwned.garmentId })
      .from(rotomPbOwned)
      .where(
        or(
          ...pairs.map((p) =>
            and(
              eq(rotomPbOwned.uuid, p.uuid),
              eq(rotomPbOwned.garmentId, p.garmentId),
            ),
          ),
        ),
      );
  }

  async findOrder(payer: string, orderKey: string): Promise<OrderRow[]> {
    return this.db
      .select({
        uuid: rotomPbOwned.uuid,
        garmentId: rotomPbOwned.garmentId,
        origin: rotomPbOwned.origin,
        giverUuid: rotomPbOwned.giverUuid,
        pricePaid: rotomPbOwned.pricePaid,
        txId: rotomPbOwned.txId,
        createdAt: rotomPbOwned.createdAt,
      })
      .from(rotomPbOwned)
      .where(
        and(
          eq(rotomPbOwned.orderKey, orderKey),
          or(eq(rotomPbOwned.uuid, payer), eq(rotomPbOwned.giverUuid, payer)),
        ),
      );
  }

  /**
   * Ledger, delivery rows and ownership rows commit together or not at all. `charge` runs first:
   * it locks both accounts, so a concurrent double submit waits here and then sees the replay.
   */
  async purchase(
    input: PurchaseInput,
    charge: (
      tx: DrizzleTx,
    ) => Promise<{ transactionId: number; replayed: boolean }>,
  ): Promise<PurchaseResult> {
    try {
      return await retryDeadlocks(() =>
        this.db.transaction(async (tx) => {
          const { transactionId, replayed } = await charge(tx);
          if (replayed) throw new Replayed(transactionId);

          const inventoryIds: number[] = [];
          for (const line of input.lines) {
            const [res] = await tx.insert(rotomInventory).values({
              uuid: line.ownerUuid,
              itemId: line.itemId,
              itemType: line.itemType,
              itemData: line.itemData,
              amount: 1,
              used: 0,
              sourceType: line.sourceType,
              rarity: 'common',
            });
            inventoryIds.push(res.insertId);
          }

          await tx.insert(rotomPbOwned).values(
            input.lines.map((line, i) => ({
              uuid: line.ownerUuid,
              garmentId: line.garmentId,
              origin: line.origin,
              giverUuid: line.giverUuid,
              note: line.note,
              pricePaid: line.pricePaid,
              txId: transactionId,
              inventoryId: inventoryIds[i],
              orderKey: input.orderKey,
            })),
          );

          return {
            replayed: false as const,
            txId: transactionId,
            rows: input.lines.map((l) => ({
              uuid: l.ownerUuid,
              garmentId: l.garmentId,
            })),
          };
        }),
      );
    } catch (error) {
      if (error instanceof Replayed) {
        return { replayed: true, txId: error.txId };
      }
      throw error;
    }
  }
}
