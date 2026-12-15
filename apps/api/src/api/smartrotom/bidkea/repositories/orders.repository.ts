import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import { retryDeadlocks } from '@api/_utils/drizzle/retry-deadlocks';
import { rotomInventory, rotomUsers } from '@/_db/schema/SmartRotom';
import {
  starBankTransactions,
  starBankUserAccounts,
} from '@/_db/schema/SmartRotomStarBank';
import {
  rotomBidkeaEditionUnits,
  rotomBidkeaEditions,
  rotomBidkeaOrderLines,
  rotomBidkeaOrders,
  rotomBidkeaPieces,
} from '@/_db/schema/SmartRotomBidkea';
import {
  DeliveryRowInput,
  DirectoryPlayer,
  IBidkeaOrdersRepository,
  OrderRow,
  PendingOrderInput,
  PickupRow,
  SentGiftRow,
} from './interfaces/orders.repository.interface';
import { claimEditionUnits, releaseEditionUnits } from './editions.repository';

/** The sender of a gift, joined by the buyer uuid (the recipient's own row is `rotomUsers`). */
const sender = alias(rotomUsers, 'bk_sender');

/** The `rotom_inventory.source_type` of everything Bidkea delivers (a Caja source). */
const SOURCE_TYPE = 'bidkea';

/** «07» of 40, «007» of 100: the number padded to the run's width, at least two digits. */
export function padEditionNumber(n: number, tirada: number): string {
  return String(n).padStart(Math.max(2, String(tirada).length), '0');
}

/** The name a numbered piece carries in game (RF-63): «Piano · Edición de invierno n.º 07 de 40». */
export function editionGrantName(
  pieceName: string,
  serie: string,
  n: number,
  tirada: number,
): string {
  return `${pieceName} · ${serie} n.º ${padEditionNumber(n, tirada)} de ${tirada}`;
}

function isDuplicateKey(error: unknown): boolean {
  const e = error as {
    code?: string;
    errno?: number;
    cause?: { code?: string; errno?: number };
  } | null;
  return (
    e?.cause?.code === 'ER_DUP_ENTRY' ||
    e?.code === 'ER_DUP_ENTRY' ||
    e?.cause?.errno === 1062 ||
    e?.errno === 1062
  );
}

/** Orders and their lines. It owns `db.transaction`: no service may inject the connection. */
@Injectable()
export class BidkeaOrdersRepository implements IBidkeaOrdersRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  async createPending(
    input: PendingOrderInput,
  ): Promise<{ order: OrderRow; created: boolean }> {
    try {
      // Edition lines claim their number in the same transaction (row lock on the edition), so a
      // sold-out, closed or owned run refuses the whole order before anything is charged.
      const orderId = await retryDeadlocks(() =>
        this.db.transaction(async (tx) => {
          const [res] = await tx.insert(rotomBidkeaOrders).values({
            code: input.code,
            buyerUuid: input.buyerUuid,
            idempotencyKey: input.idempotencyKey,
            status: 'pending',
            total: input.total,
            recipientUuid: input.recipientUuid ?? null,
            note: input.note ?? null,
          });
          await tx.insert(rotomBidkeaOrderLines).values(
            input.lines.map((l) => ({
              orderId: res.insertId,
              pieceId: l.pieceId,
              qty: l.qty,
              unitPrice: l.unitPrice,
            })),
          );
          const editionLines = input.lines.filter((l) => l.editionId);
          if (editionLines.length > 0) {
            const stored = await tx
              .select({
                id: rotomBidkeaOrderLines.id,
                pieceId: rotomBidkeaOrderLines.pieceId,
              })
              .from(rotomBidkeaOrderLines)
              .where(eq(rotomBidkeaOrderLines.orderId, res.insertId));
            const lineOf = new Map(stored.map((l) => [l.pieceId, l.id]));
            await claimEditionUnits(
              tx,
              input.buyerUuid,
              editionLines.map((l) => ({
                editionId: l.editionId!,
                pieceId: l.pieceId,
                orderLineId: lineOf.get(l.pieceId)!,
              })),
            );
          }
          return res.insertId;
        }),
      );
      return { order: (await this.load(this.db, orderId))!, created: true };
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
      const existing = await this.findByKey(
        input.buyerUuid,
        input.idempotencyKey,
      );
      // No row under (buyer, key): the collision was on `code`, which the caller redraws.
      if (!existing) throw error;
      return { order: existing, created: false };
    }
  }

  async findByKey(buyerUuid: string, key: string): Promise<OrderRow | null> {
    const [row] = await this.db
      .select({ id: rotomBidkeaOrders.id })
      .from(rotomBidkeaOrders)
      .where(
        and(
          eq(rotomBidkeaOrders.buyerUuid, buyerUuid),
          eq(rotomBidkeaOrders.idempotencyKey, key),
        ),
      );
    return row ? this.load(this.db, row.id) : null;
  }

  async markPaidWithRows(
    orderId: number,
    txId: number,
    rows: DeliveryRowInput[],
  ): Promise<OrderRow> {
    return retryDeadlocks(() =>
      this.db.transaction(async (tx) => {
        const [locked] = await tx
          .select({
            status: rotomBidkeaOrders.status,
            buyerUuid: rotomBidkeaOrders.buyerUuid,
            recipientUuid: rotomBidkeaOrders.recipientUuid,
          })
          .from(rotomBidkeaOrders)
          .where(eq(rotomBidkeaOrders.id, orderId))
          .for('update');
        if (!locked) throw new Error(`Bidkea order ${orderId} does not exist`);
        if (locked.status === 'cancelled') {
          throw new Error(`Bidkea order ${orderId} is cancelled`);
        }
        // A retry that finds the order already paid writes nothing a second time.
        if (locked.status === 'paid') {
          return { ...(await this.load(tx, orderId))!, paidNow: false };
        }

        for (const row of rows) {
          const [res] = await tx.insert(rotomInventory).values({
            // A gift's rows belong to the recipient: their Caja hands them over, not the buyer's.
            uuid: locked.recipientUuid ?? locked.buyerUuid,
            itemId: row.itemId,
            itemType: row.itemType,
            itemData: row.itemData,
            amount: row.amount,
            used: 0,
            sourceType: SOURCE_TYPE,
            rarity: 'common',
          });
          await tx
            .update(rotomBidkeaOrderLines)
            .set({ inventoryId: res.insertId })
            .where(eq(rotomBidkeaOrderLines.id, row.lineId));
        }
        await tx
          .update(rotomBidkeaOrders)
          .set({ status: 'paid', txId, paidAt: sql`CURRENT_TIMESTAMP` })
          .where(eq(rotomBidkeaOrders.id, orderId));
        return { ...(await this.load(tx, orderId))!, paidNow: true };
      }),
    );
  }

  async findChargedPending(
    buyerUuid: string,
  ): Promise<{ order: OrderRow; txId: number }[]> {
    // A read of the ledger, never a write: the charge's key is `bidkea:<code>`, scoped to the
    // paying account (UNIQUE from_account_id + idempotency_key), so the join walks that index.
    const rows = await this.db
      .select({ id: rotomBidkeaOrders.id, txId: starBankTransactions.id })
      .from(rotomBidkeaOrders)
      .innerJoin(
        starBankUserAccounts,
        eq(starBankUserAccounts.uuid, rotomBidkeaOrders.buyerUuid),
      )
      .innerJoin(
        starBankTransactions,
        and(
          eq(
            starBankTransactions.fromAccountId,
            starBankUserAccounts.accountId,
          ),
          eq(
            starBankTransactions.idempotencyKey,
            sql`CONCAT('bidkea:', ${rotomBidkeaOrders.code})`,
          ),
          eq(starBankTransactions.amount, rotomBidkeaOrders.total),
        ),
      )
      .where(
        and(
          eq(rotomBidkeaOrders.buyerUuid, buyerUuid),
          eq(rotomBidkeaOrders.status, 'pending'),
        ),
      );
    const found: { order: OrderRow; txId: number }[] = [];
    for (const row of rows) {
      const order = await this.load(this.db, row.id);
      if (order) found.push({ order, txId: row.txId });
    }
    return found;
  }

  async cancel(orderId: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [res] = await tx
        .update(rotomBidkeaOrders)
        .set({ status: 'cancelled' })
        .where(
          and(
            eq(rotomBidkeaOrders.id, orderId),
            eq(rotomBidkeaOrders.status, 'pending'),
          ),
        );
      // A refused order gives back the edition numbers it held.
      if (res.affectedRows > 0) await releaseEditionUnits(tx, orderId);
    });
  }

  async editionNames(inventoryIds: number[]): Promise<Map<number, string>> {
    if (inventoryIds.length === 0) return new Map();
    const rows = await this.db
      .select({
        inventoryId: rotomBidkeaOrderLines.inventoryId,
        pieceName: rotomBidkeaPieces.name,
        serie: rotomBidkeaEditions.serie,
        tirada: rotomBidkeaEditions.tirada,
        number: rotomBidkeaEditionUnits.number,
      })
      .from(rotomBidkeaOrderLines)
      .innerJoin(
        rotomBidkeaEditionUnits,
        eq(rotomBidkeaEditionUnits.orderLineId, rotomBidkeaOrderLines.id),
      )
      .innerJoin(
        rotomBidkeaEditions,
        eq(rotomBidkeaEditionUnits.editionId, rotomBidkeaEditions.id),
      )
      .innerJoin(
        rotomBidkeaPieces,
        eq(rotomBidkeaOrderLines.pieceId, rotomBidkeaPieces.id),
      )
      .where(inArray(rotomBidkeaOrderLines.inventoryId, inventoryIds));
    return new Map(
      rows.map((r) => [
        r.inventoryId!,
        editionGrantName(r.pieceName, r.serie, r.number, r.tirada),
      ]),
    );
  }

  listPendingByBuyer(buyerUuid: string): Promise<PickupRow[]> {
    return this.pickupRows(buyerUuid, isNull(rotomInventory.deliveredAt));
  }

  listDeliveredLast20(buyerUuid: string): Promise<PickupRow[]> {
    return this.pickupRows(
      buyerUuid,
      isNotNull(rotomInventory.deliveredAt),
      20,
    );
  }

  async listSentGifts(buyerUuid: string): Promise<SentGiftRow[]> {
    return this.db
      .select({
        orderCode: rotomBidkeaOrders.code,
        slug: rotomBidkeaPieces.slug,
        name: rotomBidkeaPieces.name,
        toName: rotomUsers.username,
        paidAt: rotomBidkeaOrders.paidAt,
        deliveredAt: rotomInventory.deliveredAt,
      })
      .from(rotomBidkeaOrders)
      .innerJoin(
        rotomBidkeaOrderLines,
        eq(rotomBidkeaOrderLines.orderId, rotomBidkeaOrders.id),
      )
      .innerJoin(
        rotomBidkeaPieces,
        eq(rotomBidkeaOrderLines.pieceId, rotomBidkeaPieces.id),
      )
      .innerJoin(
        rotomInventory,
        eq(rotomBidkeaOrderLines.inventoryId, rotomInventory.id),
      )
      .leftJoin(
        rotomUsers,
        eq(rotomBidkeaOrders.recipientUuid, rotomUsers.uuid),
      )
      .where(
        and(
          eq(rotomBidkeaOrders.buyerUuid, buyerUuid),
          eq(rotomBidkeaOrders.status, 'paid'),
          isNotNull(rotomBidkeaOrders.recipientUuid),
        ),
      )
      .orderBy(desc(rotomBidkeaOrders.paidAt), desc(rotomBidkeaOrderLines.id))
      .limit(20);
  }

  async findPlayerByName(name: string): Promise<DirectoryPlayer | null> {
    const rows = await this.db
      .select({ uuid: rotomUsers.uuid, name: rotomUsers.username })
      .from(rotomUsers)
      .where(eq(rotomUsers.username, name))
      .limit(2);
    return rows.length === 1 ? rows[0] : null;
  }

  async usernamesOf(uuids: string[]): Promise<Map<string, string>> {
    if (uuids.length === 0) return new Map();
    const rows = await this.db
      .select({ uuid: rotomUsers.uuid, name: rotomUsers.username })
      .from(rotomUsers)
      .where(inArray(rotomUsers.uuid, uuids));
    return new Map(rows.map((r) => [r.uuid, r.name]));
  }

  /**
   * The player's lines: whose delivery row is theirs (`rotom_inventory.uuid`), so a gift shows in
   * the recipient's Recogida with its sender and note, and never in the sender's.
   */
  private async pickupRows(
    playerUuid: string,
    delivery: ReturnType<typeof isNull>,
    limit?: number,
  ): Promise<PickupRow[]> {
    const query = this.db
      .select({
        orderCode: rotomBidkeaOrders.code,
        slug: rotomBidkeaPieces.slug,
        name: rotomBidkeaPieces.name,
        qty: rotomBidkeaOrderLines.qty,
        paidAt: rotomBidkeaOrders.paidAt,
        deliveredAt: rotomInventory.deliveredAt,
        editionNumber: rotomBidkeaEditionUnits.number,
        tirada: rotomBidkeaEditions.tirada,
        recipientUuid: rotomBidkeaOrders.recipientUuid,
        senderName: sender.username,
        note: rotomBidkeaOrders.note,
      })
      .from(rotomBidkeaOrderLines)
      .innerJoin(
        rotomBidkeaOrders,
        eq(rotomBidkeaOrderLines.orderId, rotomBidkeaOrders.id),
      )
      .innerJoin(
        rotomBidkeaPieces,
        eq(rotomBidkeaOrderLines.pieceId, rotomBidkeaPieces.id),
      )
      .innerJoin(
        rotomInventory,
        eq(rotomBidkeaOrderLines.inventoryId, rotomInventory.id),
      )
      .leftJoin(
        rotomBidkeaEditionUnits,
        eq(rotomBidkeaEditionUnits.orderLineId, rotomBidkeaOrderLines.id),
      )
      .leftJoin(
        rotomBidkeaEditions,
        eq(rotomBidkeaEditionUnits.editionId, rotomBidkeaEditions.id),
      )
      .leftJoin(sender, eq(rotomBidkeaOrders.buyerUuid, sender.uuid))
      .where(
        and(
          eq(rotomInventory.uuid, playerUuid),
          eq(rotomBidkeaOrders.status, 'paid'),
          delivery,
        ),
      )
      .orderBy(
        desc(rotomInventory.deliveredAt),
        desc(rotomBidkeaOrders.paidAt),
        desc(rotomBidkeaOrderLines.id),
      );
    const rows = await (limit ? query.limit(limit) : query);
    return rows.map(({ recipientUuid, senderName, note, ...row }) => ({
      ...row,
      fromName: recipientUuid ? (senderName ?? null) : null,
      note: recipientUuid ? note : null,
    }));
  }

  private async load(
    db: MySql2Database<Record<string, never>> | DrizzleTx,
    orderId: number,
  ): Promise<OrderRow | null> {
    const [order] = await db
      .select()
      .from(rotomBidkeaOrders)
      .where(eq(rotomBidkeaOrders.id, orderId));
    if (!order) return null;
    const lines = await db
      .select({
        id: rotomBidkeaOrderLines.id,
        pieceId: rotomBidkeaOrderLines.pieceId,
        qty: rotomBidkeaOrderLines.qty,
        unitPrice: rotomBidkeaOrderLines.unitPrice,
        inventoryId: rotomBidkeaOrderLines.inventoryId,
      })
      .from(rotomBidkeaOrderLines)
      .where(eq(rotomBidkeaOrderLines.orderId, orderId))
      .orderBy(rotomBidkeaOrderLines.id);
    return {
      id: order.id,
      code: order.code,
      buyerUuid: order.buyerUuid,
      idempotencyKey: order.idempotencyKey,
      status: order.status,
      total: order.total,
      txId: order.txId,
      createdAt: order.createdAt,
      paidAt: order.paidAt,
      recipientUuid: order.recipientUuid,
      note: order.note,
      lines,
    };
  }
}
