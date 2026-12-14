import * as dotenv from 'dotenv';

import { and, asc, eq, like } from 'drizzle-orm';
import { MySql2Database, drizzle } from 'drizzle-orm/mysql2';
import * as mysql from 'mysql2/promise';
import pino from 'pino';

import {
  starBankAccounts,
  starBankTransactions,
  starBankUserAccounts,
} from '../_db/schema/SmartRotomStarBank';
import { NewTaxiTrip, rotomTaxiTrips } from '../_db/schema/SmartRotomTaxi';
import { TAXI_ACCOUNT } from '../api/smartrotom/starbank/house-accounts';
import {
  MINIMUM_FARE,
  PRICE_PER_BLOCK,
  TRIP_CONCEPT_PREFIX,
} from '../api/smartrotom/taxi/fare';

const logger = pino({ name: 'taxi-trips-backfill' });

const BATCH = 500;

type Db = MySql2Database<Record<string, never>>;

/**
 * One-off: records every Taxi fare already in the StarBank ledger as a `legacy` trip in
 * `rotom_taxi_trips`, so Mis viajes and the Pasaporte keep the history from before the table.
 * Legacy rows are history only: they never seal a Bonotaxi box (everyone starts at 0/9).
 *
 * Idempotent at the database level: `transaction_id` is unique and the insert is
 * INSERT IGNORE, so a re-run inserts only the ledger rows not recorded yet (including trips
 * paid between the migration and the deploy of the code that writes the rows). Reads the
 * ledger, writes only `rotom_taxi_trips`, never touches a balance.
 */
export async function backfillTaxiTrips(
  db: Db,
): Promise<{ inserted: number; skipped: number }> {
  const [taxi] = await db
    .select({ id: starBankAccounts.id })
    .from(starBankAccounts)
    .where(
      and(
        eq(starBankAccounts.type, TAXI_ACCOUNT.type),
        eq(starBankAccounts.name, TAXI_ACCOUNT.name),
      ),
    );
  if (!taxi) {
    logger.warn(
      `House account "${TAXI_ACCOUNT.name}" does not exist: no fares to backfill.`,
    );
    return { inserted: 0, skipped: 0 };
  }

  // The payer's TITULAR, the same attribution `findFaresInto` used: a fare paid from a shared
  // account counts as the account owner's trip.
  const fares = await db
    .select({
      id: starBankTransactions.id,
      amount: starBankTransactions.amount,
      reason: starBankTransactions.reason,
      date: starBankTransactions.date,
      uuid: starBankUserAccounts.uuid,
    })
    .from(starBankTransactions)
    .innerJoin(
      starBankUserAccounts,
      and(
        eq(starBankUserAccounts.accountId, starBankTransactions.fromAccountId),
        eq(starBankUserAccounts.role, 'TITULAR'),
      ),
    )
    .where(
      and(
        eq(starBankTransactions.toAccountId, taxi.id),
        like(starBankTransactions.reason, `${TRIP_CONCEPT_PREFIX}%`),
      ),
    )
    .orderBy(asc(starBankTransactions.id));

  const rows: NewTaxiTrip[] = fares.map((fare) => ({
    uuid: fare.uuid,
    stopId: fare.reason.slice(TRIP_CONCEPT_PREFIX.length),
    // The ledger keeps no distance: invert the fare, as the old history did.
    distance: Math.max(
      0,
      Math.round((fare.amount - MINIMUM_FARE) / PRICE_PER_BLOCK),
    ),
    fullFare: fare.amount,
    charged: fare.amount,
    kind: 'legacy',
    transactionId: fare.id,
    createdAt: new Date(fare.date),
  }));

  let inserted = 0;
  for (let i = 0; i < rows.length; i += BATCH) {
    const [result] = await db
      .insert(rotomTaxiTrips)
      .ignore()
      .values(rows.slice(i, i + BATCH));
    inserted += result.affectedRows;
  }

  return { inserted, skipped: rows.length - inserted };
}

async function main() {
  dotenv.config({ quiet: true });
  const { env } = await import('@/config/env');
  const DATABASE_URL = env.DATABASE_URL;
  if (!DATABASE_URL) throw new Error('DATABASE_URL env var is required');

  const connection = await mysql.createConnection(DATABASE_URL);
  const db = drizzle(connection);

  logger.info('Backfilling Taxi trips from the StarBank ledger…');
  const { inserted, skipped } = await backfillTaxiTrips(db);
  logger.info(`Done: ${inserted} inserted, ${skipped} already recorded.`);

  await connection.end();
}

if (require.main === module) {
  main().catch((error) => {
    logger.error(error);
    process.exit(1);
  });
}
