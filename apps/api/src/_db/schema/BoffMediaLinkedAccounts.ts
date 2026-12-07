import {
  boolean,
  foreignKey,
  index,
  int,
  mysqlTable,
  primaryKey,
  timestamp,
  varchar,
} from 'drizzle-orm/mysql-core';
import { boffMediaUsers } from './BoffMedia';

/**
 * Account-level detail of a Twitch link: the login and the D2 wall consent.
 * No Twitch token is stored. No row means wall off.
 */
export const boffMediaUserTwitchLinks = mysqlTable(
  'boffmedia_user_twitch_links',
  {
    userId: int('user_id').notNull(),
    login: varchar('login', { length: 25 }).notNull(),
    wallConsent: boolean('wall_consent').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (t) => ({
    pk: primaryKey({ name: 'butl_pk', columns: [t.userId] }),
    userFk: foreignKey({
      name: 'butl_user_fk',
      columns: [t.userId],
      foreignColumns: [boffMediaUsers.id],
    }).onDelete('cascade'),
    wallConsentIdx: index('butl_wall_consent_idx').on(t.wallConsent),
  }),
);

export type BoffMediaUserTwitchLink =
  typeof boffMediaUserTwitchLinks.$inferSelect;
export type NewBoffMediaUserTwitchLink =
  typeof boffMediaUserTwitchLinks.$inferInsert;
