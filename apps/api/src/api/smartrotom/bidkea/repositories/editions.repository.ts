import { Inject, Injectable } from '@nestjs/common';
import { asc, count, eq, inArray, max, sql } from 'drizzle-orm';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import type { DrizzleTx } from '@api/_utils/drizzle/drizzle-tx';
import {
  rotomBidkeaEditionUnits,
  rotomBidkeaEditions,
  rotomBidkeaOrderLines,
  rotomBidkeaOrders,
  rotomBidkeaPieces,
} from '@/_db/schema/SmartRotomBidkea';
import {
  EditionClaim,
  EditionListRow,
  EditionRefusedError,
  EditionRow,
  EditionUpsert,
  IBidkeaEditionsRepository,
} from './interfaces/editions.repository.interface';

const EDITION_COLUMNS = {
  id: rotomBidkeaEditions.id,
  pieceId: rotomBidkeaEditions.pieceId,
  serie: rotomBidkeaEditions.serie,
  tirada: rotomBidkeaEditions.tirada,
  startsAt: rotomBidkeaEditions.startsAt,
  endsAt: rotomBidkeaEditions.endsAt,
};

/** The smallest number from 1 not yet issued: a number freed by a refused order is reused. */
export function nextFreeNumber(taken: readonly number[]): number {
  const used = new Set(taken);
  let n = 1;
  while (used.has(n)) n += 1;
  return n;
}

/**
 * Claims one numbered unit per edition line, inside the caller's order transaction (before any
 * charge). Each edition row is locked FOR UPDATE, in id order so two baskets never wait on each
 * other crosswise, and its units are read with a locking read, so two buyers of the last unit are
 * serialized: the second one finds it gone. The window is judged on the database clock. Throws
 * `EditionRefusedError` naming the piece, which rolls the whole order back. `judgeWindow: false`
 * is for completing a paid order whose units were given back (review W-M3): stock and ownership
 * still hold, the window was judged when the player paid.
 */
export async function claimEditionUnits(
  tx: DrizzleTx,
  buyerUuid: string,
  claims: readonly EditionClaim[],
  { judgeWindow = true }: { judgeWindow?: boolean } = {},
): Promise<void> {
  const ordered = [...claims].sort((a, b) => a.editionId - b.editionId);
  for (const claim of ordered) {
    const [edition] = await tx
      .select({
        tirada: rotomBidkeaEditions.tirada,
        started: sql<number>`(${rotomBidkeaEditions.startsAt} <= NOW())`,
        ended: sql<number>`(${rotomBidkeaEditions.endsAt} <= NOW())`,
      })
      .from(rotomBidkeaEditions)
      .where(eq(rotomBidkeaEditions.id, claim.editionId))
      .for('update');
    if (!edition) throw new EditionRefusedError(claim.pieceId, 'closed');

    const units = await tx
      .select({
        number: rotomBidkeaEditionUnits.number,
        buyerUuid: rotomBidkeaEditionUnits.buyerUuid,
      })
      .from(rotomBidkeaEditionUnits)
      .where(eq(rotomBidkeaEditionUnits.editionId, claim.editionId))
      .for('update');

    if (units.some((u) => u.buyerUuid === buyerUuid)) {
      throw new EditionRefusedError(claim.pieceId, 'owned');
    }
    if (units.length >= edition.tirada) {
      throw new EditionRefusedError(claim.pieceId, 'soldOut');
    }
    if (judgeWindow && (!Number(edition.started) || Number(edition.ended))) {
      throw new EditionRefusedError(claim.pieceId, 'closed');
    }

    await tx.insert(rotomBidkeaEditionUnits).values({
      editionId: claim.editionId,
      number: nextFreeNumber(units.map((u) => u.number)),
      buyerUuid,
      orderLineId: claim.orderLineId,
    });
  }
}

/** Frees the numbers a refused order held (its lines stay, the order is cancelled beside this). */
export async function releaseEditionUnits(
  tx: DrizzleTx,
  orderId: number,
): Promise<void> {
  await tx
    .delete(rotomBidkeaEditionUnits)
    .where(
      inArray(
        rotomBidkeaEditionUnits.orderLineId,
        tx
          .select({ id: rotomBidkeaOrderLines.id })
          .from(rotomBidkeaOrderLines)
          .where(eq(rotomBidkeaOrderLines.orderId, orderId)),
      ),
    );
}

@Injectable()
export class BidkeaEditionsRepository implements IBidkeaEditionsRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  async listForCatalogue(viewerUuid?: string): Promise<EditionListRow[]> {
    const editions = await this.db
      .select({ ...EDITION_COLUMNS, slug: rotomBidkeaPieces.slug })
      .from(rotomBidkeaEditions)
      .innerJoin(
        rotomBidkeaPieces,
        eq(rotomBidkeaEditions.pieceId, rotomBidkeaPieces.id),
      )
      .where(eq(rotomBidkeaPieces.active, true))
      .orderBy(asc(rotomBidkeaPieces.sortOrder), asc(rotomBidkeaPieces.id));
    if (editions.length === 0) return [];
    const ids = editions.map((e) => e.id);

    const stock = await this.db
      .select({
        editionId: rotomBidkeaEditionUnits.editionId,
        taken: count(),
        lastPaidAt: max(rotomBidkeaOrders.paidAt),
      })
      .from(rotomBidkeaEditionUnits)
      .innerJoin(
        rotomBidkeaOrderLines,
        eq(rotomBidkeaEditionUnits.orderLineId, rotomBidkeaOrderLines.id),
      )
      .innerJoin(
        rotomBidkeaOrders,
        eq(rotomBidkeaOrderLines.orderId, rotomBidkeaOrders.id),
      )
      .where(inArray(rotomBidkeaEditionUnits.editionId, ids))
      .groupBy(rotomBidkeaEditionUnits.editionId);
    const stockById = new Map(stock.map((s) => [s.editionId, s]));

    const mine = viewerUuid
      ? await this.db
          .select({
            editionId: rotomBidkeaEditionUnits.editionId,
            number: rotomBidkeaEditionUnits.number,
            paidAt: rotomBidkeaOrders.paidAt,
          })
          .from(rotomBidkeaEditionUnits)
          .innerJoin(
            rotomBidkeaOrderLines,
            eq(rotomBidkeaEditionUnits.orderLineId, rotomBidkeaOrderLines.id),
          )
          .innerJoin(
            rotomBidkeaOrders,
            eq(rotomBidkeaOrderLines.orderId, rotomBidkeaOrders.id),
          )
          .where(eq(rotomBidkeaEditionUnits.buyerUuid, viewerUuid))
      : [];
    const mineById = new Map(mine.map((m) => [m.editionId, m]));

    return editions.map((e) => {
      const s = stockById.get(e.id);
      const taken = Number(s?.taken ?? 0);
      const own = mineById.get(e.id);
      return {
        ...e,
        taken,
        soldOutAt:
          taken >= e.tirada && s?.lastPaidAt ? new Date(s.lastPaidAt) : null,
        mine: own ? { number: own.number, boughtAt: own.paidAt } : null,
      };
    });
  }

  async findByPieceIds(pieceIds: number[]): Promise<EditionRow[]> {
    if (pieceIds.length === 0) return [];
    return this.db
      .select(EDITION_COLUMNS)
      .from(rotomBidkeaEditions)
      .where(inArray(rotomBidkeaEditions.pieceId, pieceIds));
  }

  findAll(): Promise<EditionRow[]> {
    return this.db.select(EDITION_COLUMNS).from(rotomBidkeaEditions);
  }

  async upsertByPiece(edition: EditionUpsert): Promise<void> {
    await this.db
      .insert(rotomBidkeaEditions)
      .values(edition)
      .onDuplicateKeyUpdate({
        set: {
          serie: edition.serie,
          tirada: edition.tirada,
          startsAt: edition.startsAt,
          endsAt: edition.endsAt,
        },
      });
  }
}
