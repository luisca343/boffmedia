import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { and, count, desc, eq, gt, max } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  NewTaxiTrip,
  TaxiTrip,
  rotomTaxiTrips,
} from '@/_db/schema/SmartRotomTaxi';

/** The Bonotaxi card has nine boxes; the tenth trip is the free one. */
const BONO_BOXES = 9;

/**
 * Where Taxi trips are kept. The ledger stays the truth for money; this table is what a trip
 * IS, and the Bonotaxi count is derived from it rather than stored in a counter that could drift.
 */
@Injectable()
export class TaxiTripsRepository {
  constructor(
    @Inject(DRIZZLE)
    private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  async insert(row: NewTaxiTrip): Promise<number> {
    const [result] = await this.db.insert(rotomTaxiTrips).values(row);
    return result.insertId;
  }

  /** Every trip of one player, newest first, uncapped. */
  async listByUuid(uuid: string): Promise<TaxiTrip[]> {
    return this.db
      .select()
      .from(rotomTaxiTrips)
      .where(eq(rotomTaxiTrips.uuid, uuid))
      .orderBy(desc(rotomTaxiTrips.id));
  }

  /**
   * Boxes sealed on the player's Bonotaxi: `paid` trips newer than their latest `free` trip,
   * capped at nine. `legacy` rows (backfilled history) never count, and neither does anything
   * else that is not `paid`.
   */
  async bonoSealed(uuid: string): Promise<number> {
    const [lastFree] = await this.db
      .select({ id: max(rotomTaxiTrips.id) })
      .from(rotomTaxiTrips)
      .where(
        and(eq(rotomTaxiTrips.uuid, uuid), eq(rotomTaxiTrips.kind, 'free')),
      );

    const [row] = await this.db
      .select({ sealed: count() })
      .from(rotomTaxiTrips)
      .where(
        and(
          eq(rotomTaxiTrips.uuid, uuid),
          eq(rotomTaxiTrips.kind, 'paid'),
          gt(rotomTaxiTrips.id, lastFree?.id ?? 0),
        ),
      );

    return Math.min(BONO_BOXES, Number(row?.sealed ?? 0));
  }

  /**
   * For the one-off backfill: rows keyed by their ledger transaction id are skipped when the
   * unique `transaction_id` already has them, so a re-run inserts only what is new.
   * @returns how many rows were actually inserted
   */
  async insertLegacyIgnoreDuplicates(rows: NewTaxiTrip[]): Promise<number> {
    if (rows.length === 0) return 0;
    const [result] = await this.db.insert(rotomTaxiTrips).ignore().values(rows);
    return result.affectedRows;
  }
}
