import { sql } from 'drizzle-orm';
import {
  char,
  foreignKey,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  timestamp,
  unique,
  varchar,
} from 'drizzle-orm/mysql-core';
import { rotomUsers } from './SmartRotom';
import { starBankTransactions } from './SmartRotomStarBank';

// How a trip was paid for. `paid` seals a Bonotaxi box, `free` is the tenth trip the card
// covers, `legacy` is a ledger trip backfilled from before this table existed (history only:
// it never seals a box), `guest` is the row of a rider taken along on somebody else's group
// trip (charged 0, never seals a box).
export const TAXI_TRIP_KINDS = ['paid', 'free', 'legacy', 'guest'] as const;

// One row per Taxi trip. The StarBank ledger stays the truth for money; this table is what a
// trip IS (where, how far, what it would have cost, what was charged), because a free trip has
// no ledger row and the Bonotaxi count is derived from these rows.
export const rotomTaxiTrips = mysqlTable(
  'rotom_taxi_trips',
  {
    id: int('id').primaryKey().autoincrement(),
    uuid: char('uuid', { length: 36 }).notNull(),
    stopId: varchar('stop_id', { length: 64 }).notNull(),
    distance: int('distance').notNull().default(0),
    fullFare: int('full_fare').notNull().default(0),
    charged: int('charged').notNull().default(0),
    kind: mysqlEnum('kind', TAXI_TRIP_KINDS).notNull(),
    // Riders who ARRIVED with the caller on a group trip; 0 on a solo trip and on guest rows.
    riders: int('riders').notNull().default(0),
    // NULL when the trip cost nothing (no ledger transfer). Unique so the backfill can be
    // re-run: INSERT IGNORE skips every ledger row already recorded.
    transactionId: int('transaction_id').default(sql`NULL`),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => ({
    transactionUq: unique('rotom_taxi_trips_transaction_uq').on(
      t.transactionId,
    ),
    uuidCreatedIdx: index('rotom_taxi_trips_uuid_created_idx').on(
      t.uuid,
      t.createdAt,
    ),
    uuidFk: foreignKey({
      columns: [t.uuid],
      foreignColumns: [rotomUsers.uuid],
      name: 'rotom_taxi_trips_uuid_fk',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    transactionFk: foreignKey({
      columns: [t.transactionId],
      foreignColumns: [starBankTransactions.id],
      name: 'rotom_taxi_trips_transaction_fk',
    })
      .onDelete('set null')
      .onUpdate('cascade'),
  }),
);

export type TaxiTrip = typeof rotomTaxiTrips.$inferSelect;
export type NewTaxiTrip = typeof rotomTaxiTrips.$inferInsert;
