import {
  boolean,
  char,
  foreignKey,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  timestamp,
  unique,
  varchar,
} from 'drizzle-orm/mysql-core';
import { sql } from 'drizzle-orm';
import { rotomInventory, rotomUsers } from './SmartRotom';

/** Where a piece sits in the catalogue. The chip «Todo» is a filter, not a room. */
export const BIDKEA_ROOMS = [
  'salon',
  'dormitorio',
  'comedor',
  'luz',
  'deco',
  'musica',
  'taller',
  'entrada',
] as const;
export type BidkeaRoom = (typeof BIDKEA_ROOMS)[number];

/** The Armourer's Workshop skin types a furniture piece can be. */
export const BIDKEA_SKIN_TYPES = ['block', 'block_multi'] as const;
export type BidkeaSkinType = (typeof BIDKEA_SKIN_TYPES)[number];

/** `pending` is written before the StarBank charge, `paid` once the delivery rows exist. */
export const BIDKEA_ORDER_STATUSES = ['pending', 'paid', 'cancelled'] as const;
export type BidkeaOrderStatus = (typeof BIDKEA_ORDER_STATUSES)[number];

/**
 * Furniture on sale. The catalogue file (`src/seed/bidkea/catalogue.json`) is the source: the
 * loader upserts by `slug`. A piece that leaves the file is deactivated, never deleted, because
 * order lines keep pointing at it.
 */
export const rotomBidkeaPieces = mysqlTable(
  'rotom_bidkea_pieces',
  {
    id: int('id').primaryKey().autoincrement(),
    slug: varchar('slug', { length: 64 }).notNull(),
    name: varchar('name', { length: 80 }).notNull(),
    description: varchar('description', { length: 600 }).notNull(),
    room: mysqlEnum('room', BIDKEA_ROOMS).notNull(),
    price: int('price').notNull(),
    // Footprint in blocks.
    w: int('w').notNull(),
    h: int('h').notNull(),
    d: int('d').notNull(),
    // The Armourer's Workshop skin handed over at pickup (library id, e.g. `ws:/...`).
    skinId: varchar('skin_id', { length: 255 }).notNull(),
    skinType: mysqlEnum('skin_type', BIDKEA_SKIN_TYPES).notNull(),
    code: varchar('code', { length: 32 }).notNull(),
    sortOrder: int('sort_order').notNull().default(0),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (t) => ({
    slugUq: unique('bk_pieces_slug_uq').on(t.slug),
    codeUq: unique('bk_pieces_code_uq').on(t.code),
    activeSortIdx: index('bk_pieces_active_sort_idx').on(t.active, t.sortOrder),
  }),
);

/**
 * One purchase. Written `pending` BEFORE the StarBank charge so a retry with the same key finds
 * it; `code` is random (never a sequence) so an order number leaks nothing about sales.
 */
export const rotomBidkeaOrders = mysqlTable(
  'rotom_bidkea_orders',
  {
    id: int('id').primaryKey().autoincrement(),
    code: varchar('code', { length: 16 }).notNull(),
    buyerUuid: char('buyer_uuid', { length: 36 }).notNull(),
    idempotencyKey: varchar('idempotency_key', { length: 64 }).notNull(),
    status: mysqlEnum('status', BIDKEA_ORDER_STATUSES)
      .notNull()
      .default('pending'),
    total: int('total').notNull(),
    // The StarBank transaction id. No FK: ledger rows are never deleted.
    txId: int('tx_id').default(sql`NULL`),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    paidAt: timestamp('paid_at').default(sql`NULL`),
  },
  (t) => ({
    codeUq: unique('bk_orders_code_uq').on(t.code),
    buyerKeyUq: unique('bk_orders_buyer_key_uq').on(
      t.buyerUuid,
      t.idempotencyKey,
    ),
    buyerCreatedIdx: index('bk_orders_buyer_created_idx').on(
      t.buyerUuid,
      t.createdAt,
    ),
    buyerFk: foreignKey({
      name: 'bk_orders_buyer_fk',
      columns: [t.buyerUuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

/**
 * What an order holds. `unit_price` freezes the price paid; `inventory_id` points at the
 * `rotom_inventory` delivery row the same transaction wrote (NULL until the order is paid).
 */
export const rotomBidkeaOrderLines = mysqlTable(
  'rotom_bidkea_order_lines',
  {
    id: int('id').primaryKey().autoincrement(),
    orderId: int('order_id').notNull(),
    pieceId: int('piece_id').notNull(),
    qty: int('qty').notNull(),
    unitPrice: int('unit_price').notNull(),
    inventoryId: int('inventory_id').default(sql`NULL`),
  },
  (t) => ({
    orderPieceUq: unique('bk_lines_order_piece_uq').on(t.orderId, t.pieceId),
    pieceIdx: index('bk_lines_piece_idx').on(t.pieceId),
    orderFk: foreignKey({
      name: 'bk_lines_order_fk',
      columns: [t.orderId],
      foreignColumns: [rotomBidkeaOrders.id],
    }).onDelete('cascade'),
    pieceFk: foreignKey({
      name: 'bk_lines_piece_fk',
      columns: [t.pieceId],
      foreignColumns: [rotomBidkeaPieces.id],
    }).onDelete('restrict'),
    inventoryFk: foreignKey({
      name: 'bk_lines_inventory_fk',
      columns: [t.inventoryId],
      foreignColumns: [rotomInventory.id],
    }).onDelete('set null'),
  }),
);

/**
 * A piece a player marked with the heart (Guardados). One row per player and piece, so the list
 * follows them between the game and the browser. A piece taken off sale stays saved: the screen
 * dims it rather than losing it.
 */
export const rotomBidkeaSaved = mysqlTable(
  'rotom_bidkea_saved',
  {
    uuid: char('uuid', { length: 36 }).notNull(),
    pieceId: int('piece_id').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ name: 'bk_saved_pk', columns: [t.uuid, t.pieceId] }),
    pieceIdx: index('bk_saved_piece_idx').on(t.pieceId),
    uuidFk: foreignKey({
      name: 'bk_saved_uuid_fk',
      columns: [t.uuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    pieceFk: foreignKey({
      name: 'bk_saved_piece_fk',
      columns: [t.pieceId],
      foreignColumns: [rotomBidkeaPieces.id],
    }).onDelete('cascade'),
  }),
);

export type RotomBidkeaPiece = typeof rotomBidkeaPieces.$inferSelect;
export type NewRotomBidkeaPiece = typeof rotomBidkeaPieces.$inferInsert;
export type RotomBidkeaOrder = typeof rotomBidkeaOrders.$inferSelect;
export type NewRotomBidkeaOrder = typeof rotomBidkeaOrders.$inferInsert;
export type RotomBidkeaOrderLine = typeof rotomBidkeaOrderLines.$inferSelect;
export type NewRotomBidkeaOrderLine = typeof rotomBidkeaOrderLines.$inferInsert;
export type RotomBidkeaSaved = typeof rotomBidkeaSaved.$inferSelect;
