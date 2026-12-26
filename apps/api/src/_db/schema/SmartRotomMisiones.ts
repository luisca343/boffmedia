import {
  boolean,
  char,
  foreignKey,
  index,
  int,
  mysqlTable,
  primaryKey,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/mysql-core';

// Event missions: a staff-authored window during which a set of quests is marked on the
// SmartRotom boards. Misiones-owned, not the gobierno eventos (those are build contests
// with their own lifecycle).

export const misionesEvents = mysqlTable(
  'rotom_misiones_events',
  {
    id: int('id').primaryKey().autoincrement(),
    title: varchar('title', { length: 80 }).notNull(),
    description: text('description').notNull(),
    opensAt: timestamp('opens_at').notNull(),
    closesAt: timestamp('closes_at').notNull(),
    // Early close by staff; the public read also requires opens_at <= now < closes_at.
    closed: boolean('closed').notNull().default(false),
    // The staff player's in-game uuid (WINGULL2_ADMIN is a rotom_users role). No FK, like the
    // other `created_by_uuid` columns in SmartRotomGobierno: a uuid, not a Boffmedia user id.
    createdByUuid: char('created_by_uuid', { length: 36 }).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => [
    // Public read: not closed, opens_at <= now < closes_at. Also the overlap check's
    // event-side filter (closed + date range).
    index('rmev_open_idx').on(t.closed, t.opensAt, t.closesAt),
  ],
);

export type MisionesEvent = typeof misionesEvents.$inferSelect;

// `quest_id` points at a quest on the external quest server (teras), not at a table in
// this database, so it has no FK. Validity is checked against the quest cache on save.
export const misionesEventQuests = mysqlTable(
  'rotom_misiones_event_quests',
  {
    eventId: int('event_id').notNull(),
    questId: int('quest_id').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.eventId, t.questId], name: 'rmeq_pk' }),
    // Lookup by quest, and the overlap check ("is this quest in another open event?").
    index('rmeq_quest_idx').on(t.questId),
    foreignKey({
      name: 'rmeq_event_fk',
      columns: [t.eventId],
      foreignColumns: [misionesEvents.id],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  ],
);

export type MisionesEventQuest = typeof misionesEventQuests.$inferSelect;
