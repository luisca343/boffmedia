import {
  char,
  foreignKey,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  timestamp,
  varchar,
} from 'drizzle-orm/mysql-core';
import { rotomInventory, rotomUsers } from './SmartRotom';

/** How a garment came to be owned. `regalo` is reserved for gifts (a later slice). */
export const PB_OWNED_ORIGINS = ['compra', 'regalo'] as const;
export type PbOwnedOrigin = (typeof PB_OWNED_ORIGINS)[number];

/**
 * Garments a player owns in Pull&Bewear. A row exists only once paid: it is written in the same
 * transaction as the StarBank ledger row and the `rotom_inventory` delivery row, so there is no
 * pending state. One garment per player (composite primary key), which is also what stops a
 * double purchase at the database level. `tx_id` is the StarBank transaction id and carries no
 * foreign key: ledger rows are never deleted.
 */
export const rotomPbOwned = mysqlTable(
  'rotom_pb_owned',
  {
    uuid: char('uuid', { length: 36 }).notNull(),
    garmentId: varchar('garment_id', { length: 48 }).notNull(),
    origin: mysqlEnum('origin', PB_OWNED_ORIGINS).notNull().default('compra'),
    giverUuid: char('giver_uuid', { length: 36 }),
    note: varchar('note', { length: 80 }),
    pricePaid: int('price_paid').notNull().default(0),
    txId: int('tx_id'),
    inventoryId: int('inventory_id'),
    orderKey: varchar('order_key', { length: 36 }).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ name: 'pb_owned_pk', columns: [t.uuid, t.garmentId] }),
    orderIdx: index('pb_owned_order_idx').on(t.orderKey),
    giverIdx: index('pb_owned_giver_idx').on(t.giverUuid),
    uuidFk: foreignKey({
      name: 'pb_owned_uuid_fk',
      columns: [t.uuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    giverFk: foreignKey({
      name: 'pb_owned_giver_fk',
      columns: [t.giverUuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('set null')
      .onUpdate('cascade'),
    inventoryFk: foreignKey({
      name: 'pb_owned_inventory_fk',
      columns: [t.inventoryId],
      foreignColumns: [rotomInventory.id],
    })
      .onDelete('set null')
      .onUpdate('cascade'),
  }),
);

export type RotomPbOwned = typeof rotomPbOwned.$inferSelect;
export type NewRotomPbOwned = typeof rotomPbOwned.$inferInsert;

/**
 * Garments a player has saved with the heart. A list, not ownership: a row survives buying the
 * garment and the end of its collection, and goes only when the player removes it. `garment_id`
 * carries no foreign key because garments live in the catalogue file, not in a table.
 */
export const rotomPbSaved = mysqlTable(
  'rotom_pb_saved',
  {
    uuid: char('uuid', { length: 36 }).notNull(),
    garmentId: varchar('garment_id', { length: 48 }).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ name: 'pb_saved_pk', columns: [t.uuid, t.garmentId] }),
    uuidFk: foreignKey({
      name: 'pb_saved_uuid_fk',
      columns: [t.uuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type RotomPbSaved = typeof rotomPbSaved.$inferSelect;
