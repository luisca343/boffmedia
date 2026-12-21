import { sql } from 'drizzle-orm';
import {
  boolean,
  char,
  foreignKey,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  timestamp,
  varchar,
} from 'drizzle-orm/mysql-core';
import { rotomNotifications, rotomReplays, rotomUsers } from './SmartRotom';
import { pokedexRegistry } from './SmartRotomPokedex';

export const ROOKER_POST_TYPES = [
  'text',
  'media',
  'capture',
  'battle',
] as const;
export type RookerPostType = (typeof ROOKER_POST_TYPES)[number];

export const ROOKER_REACTION_TYPES = [
  'heart',
  'pokeball',
  'choque',
  'shiny',
  'fuego',
] as const;
export type RookerReactionType = (typeof ROOKER_REACTION_TYPES)[number];

// Official accounts (SL4). A profile row with an institution is the house account of
// that institution: verified seal, institution avatar, and it is where staff publish
// and pin official notices. NULL = an ordinary player.
export const ROOKER_INSTITUTIONS = ['gobierno', 'liga'] as const;
export type RookerInstitution = (typeof ROOKER_INSTITUTIONS)[number];

// Lugar (SL10): where a player stood when they wrote the trino, as read from the game. The
// dimension is the game's own id (minecraft:overworld, a modded one...), so it is free text up
// to 64 characters and the web maps the ones it knows to a label.
export interface RookerPostPlace {
  name?: string;
  dimension: string;
  x: number;
  y: number;
  z: number;
}

// Pantalla (SL8): the reader's four display preferences, kept on the account so they follow
// the player across the game window, the desktop app and the phone. Values mirror the web's
// RookerDisplay (apps/web .../rooker/_utils/display.ts); the DTO validates each one.
export const ROOKER_DISPLAY_STYLES = ['plumaje', 'clasico'] as const;
export const ROOKER_DISPLAY_INKS = [
  'amarillo',
  'azul',
  'menta',
  'rosa',
  'naranja',
] as const;
export const ROOKER_DISPLAY_DENSITIES = ['comodo', 'compacto'] as const;
export const ROOKER_DISPLAY_REACTIONS = ['cinco', 'solo'] as const;
export interface RookerDisplayPrefs {
  style: (typeof ROOKER_DISPLAY_STYLES)[number];
  ink: (typeof ROOKER_DISPLAY_INKS)[number];
  density: (typeof ROOKER_DISPLAY_DENSITIES)[number];
  reactions: (typeof ROOKER_DISPLAY_REACTIONS)[number];
}

export const rookerProfiles = mysqlTable(
  'rotom_rooker_profiles',
  {
    uuid: char('uuid', { length: 36 })
      .primaryKey()
      .references(() => rotomUsers.uuid, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    handle: varchar('handle', { length: 32 }).notNull().unique(),
    displayName: varchar('display_name', { length: 48 }),
    bio: varchar('bio', { length: 280 }),
    link: varchar('link', { length: 120 }),
    // The pokémon shown as banner/partner. Validated against the owner's pokédex
    // (must be a caught species) by the service — no FK, since rotom_pokedex is
    // keyed by row id, not by species.
    partnerPokemonId: int('partner_pokemon_id'),
    institution: mysqlEnum('institution', ROOKER_INSTITUTIONS),
    // Vitrina (SL8): the player's chosen shelf, up to eight rotom_pokedex row ids in display
    // order. No FK on purpose (a JSON list): the service checks every id is the owner's own
    // caught row on write, and a row that later disappears is simply not shown. NULL = the 8
    // newest captures, as before.
    vitrina: json('vitrina').$type<number[]>(),
    // The trino pinned to the top of the profile's Trinos tab. Not `posts.pinned`, which means
    // «fijado por el nido» for institutions. SET NULL if the trino row is ever hard-deleted.
    pinnedPostId: int('pinned_post_id'),
    displayPrefs: json('display_prefs').$type<RookerDisplayPrefs>(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (t) => ({
    pinnedPostFk: foreignKey({
      columns: [t.pinnedPostId],
      foreignColumns: [rookerPosts.id],
      name: 'rrp_pinned_post_fk',
    }).onDelete('set null'),
  }),
);

export type RookerProfile = typeof rookerProfiles.$inferSelect;
export type NewRookerProfile = typeof rookerProfiles.$inferInsert;

export const rookerPosts = mysqlTable(
  'rotom_rooker_posts',
  {
    id: int('id').primaryKey().autoincrement(),
    uuid: char('uuid', { length: 36 })
      .notNull()
      .references(() => rotomUsers.uuid, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    text: varchar('text', { length: 280 }),
    type: varchar('type', { length: 16 }).notNull().default('text'),
    parentId: int('parent_id'),
    // Citar (SL9): the trino this one quotes. A hard delete only happens through the account
    // cascade (posts are soft-deleted), so SET NULL; reads resolve the quote one level deep.
    quoteId: int('quote_id'),
    pinned: boolean('pinned').notNull().default(false),
    mediaUrl: varchar('media_url', { length: 512 }),
    // Lugar (SL10): NULL for every trino that does not carry one. Part of the trino's one
    // attachment, so it is never set next to media, capture, battle or poll.
    place: json('place').$type<RookerPostPlace>(),
    captureId: int('capture_id').references(() => pokedexRegistry.id, {
      onDelete: 'set null',
      onUpdate: 'cascade',
    }),
    replayId: int('replay_id').references(() => rotomReplays.id, {
      onDelete: 'set null',
      onUpdate: 'cascade',
    }),
    // Soft delete: a row with deleted_at set is hidden from every read; its author can restore it.
    deletedAt: timestamp('deleted_at').default(sql`NULL`),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (t) => ({
    uuidIdx: index('rotom_rooker_posts_uuid_idx').on(t.uuid),
    parentIdx: index('rotom_rooker_posts_parent_idx').on(t.parentId),
    createdIdx: index('rotom_rooker_posts_created_idx').on(t.createdAt),
    // Self-FK: deleting a trino orphans its replies rather than cascading them away.
    parentFk: foreignKey({
      columns: [t.parentId],
      foreignColumns: [t.id],
      name: 'rotom_rooker_posts_parent_fk',
    }).onDelete('set null'),
    quoteFk: foreignKey({
      columns: [t.quoteId],
      foreignColumns: [t.id],
      name: 'rrp_quote_fk',
    }).onDelete('set null'),
  }),
);

export type RookerPost = typeof rookerPosts.$inferSelect;
export type NewRookerPost = typeof rookerPosts.$inferInsert;

// Encuesta (SL9): one poll per trino. `options` is the JSON list of 2 to 4 labels; a poll is
// closed once `expires_at` has passed (read-time, no job). Votes are final: one row per
// (poll, player), the composite PK is the constraint.
export const rookerPolls = mysqlTable(
  'rotom_rooker_polls',
  {
    postId: int('post_id').primaryKey(),
    options: json('options').$type<string[]>().notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => ({
    postFk: foreignKey({
      columns: [t.postId],
      foreignColumns: [rookerPosts.id],
      name: 'rrpoll_post_fk',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type RookerPoll = typeof rookerPolls.$inferSelect;

export const rookerPollVotes = mysqlTable(
  'rotom_rooker_poll_votes',
  {
    postId: int('post_id').notNull(),
    uuid: char('uuid', { length: 36 }).notNull(),
    optionIndex: int('option_index').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.postId, t.uuid] }),
    pollFk: foreignKey({
      columns: [t.postId],
      foreignColumns: [rookerPolls.postId],
      name: 'rrpv_poll_fk',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    uuidFk: foreignKey({
      columns: [t.uuid],
      foreignColumns: [rotomUsers.uuid],
      name: 'rrpv_uuid_fk',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type RookerPollVote = typeof rookerPollVotes.$inferSelect;

// One reaction per user per post — the composite PK is the constraint. Reacting
// again with a different type REPLACES the previous one (upsert), same type toggles OFF.
export const rookerReactions = mysqlTable(
  'rotom_rooker_reactions',
  {
    postId: int('post_id')
      .notNull()
      .references(() => rookerPosts.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    uuid: char('uuid', { length: 36 })
      .notNull()
      .references(() => rotomUsers.uuid, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    type: varchar('type', { length: 12 }).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.postId, t.uuid] }),
    // «Lo más sonado hoy» reads reactions by date.
    createdIdx: index('rotom_rooker_reactions_created_idx').on(
      t.createdAt,
      t.postId,
    ),
  }),
);

export type RookerReaction = typeof rookerReactions.$inferSelect;

export const rookerRetrinos = mysqlTable(
  'rotom_rooker_retrinos',
  {
    postId: int('post_id')
      .notNull()
      .references(() => rookerPosts.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    uuid: char('uuid', { length: 36 })
      .notNull()
      .references(() => rotomUsers.uuid, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.postId, t.uuid] }),
  }),
);

export type RookerRetrino = typeof rookerRetrinos.$inferSelect;

export const rookerBookmarks = mysqlTable(
  'rotom_rooker_bookmarks',
  {
    postId: int('post_id')
      .notNull()
      .references(() => rookerPosts.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    uuid: char('uuid', { length: 36 })
      .notNull()
      .references(() => rotomUsers.uuid, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.postId, t.uuid] }),
  }),
);

export type RookerBookmark = typeof rookerBookmarks.$inferSelect;

export const rookerFollows = mysqlTable(
  'rotom_rooker_follows',
  {
    followerUuid: char('follower_uuid', { length: 36 })
      .notNull()
      .references(() => rotomUsers.uuid, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    followeeUuid: char('followee_uuid', { length: 36 })
      .notNull()
      .references(() => rotomUsers.uuid, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.followerUuid, t.followeeUuid] }),
    followeeIdx: index('rotom_rooker_follows_followee_idx').on(t.followeeUuid),
  }),
);

export type RookerFollow = typeof rookerFollows.$inferSelect;

// Derived index, not a source of truth: the service re-parses #tags out of
// post.text on create. Trends GROUP BY tag over this table.
export const rookerHashtags = mysqlTable(
  'rotom_rooker_hashtags',
  {
    postId: int('post_id')
      .notNull()
      .references(() => rookerPosts.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    tag: varchar('tag', { length: 64 }).notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.postId, t.tag] }),
    tagIdx: index('rotom_rooker_hashtags_tag_idx').on(t.tag, t.postId),
  }),
);

export type RookerHashtag = typeof rookerHashtags.$inferSelect;

// Safety (SL6): one row per player who mutes or blocks another. `block` hides both ways,
// removes follows both ways and stops the blocked player following, reacting to or replying
// to the blocker; `mute` only hides the muted player's trinos and retrinos from the muter,
// who is never told. A block replaces a mute (same primary key). Institution accounts are
// never a target: the service refuses them.
export const ROOKER_BLOCK_KINDS = ['block', 'mute'] as const;
export type RookerBlockKind = (typeof ROOKER_BLOCK_KINDS)[number];

export const rookerBlocks = mysqlTable(
  'rotom_rooker_blocks',
  {
    blockerUuid: char('blocker_uuid', { length: 36 }).notNull(),
    targetUuid: char('target_uuid', { length: 36 }).notNull(),
    kind: mysqlEnum('kind', ROOKER_BLOCK_KINDS).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.blockerUuid, t.targetUuid] }),
    targetIdx: index('rrb_target_idx').on(t.targetUuid),
    blockerFk: foreignKey({
      columns: [t.blockerUuid],
      foreignColumns: [rotomUsers.uuid],
      name: 'rrb_blocker_fk',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    targetFk: foreignKey({
      columns: [t.targetUuid],
      foreignColumns: [rotomUsers.uuid],
      name: 'rrb_target_fk',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type RookerBlock = typeof rookerBlocks.$inferSelect;

// Notification refs (SL7): the generic rotom_notifications row stays the bell's source of
// truth (title/body/link), and this table says what each Rooker row is ABOUT — which kind,
// which player caused it, which trino — so the inbox can group, filter and dedupe in SQL.
// One row per (recipient, actor, kind, trino): the recipient lives on the notification, so
// the dedupe lookup joins on it. Rows written before SL7 have no ref and read as legacy.
export const ROOKER_NOTIFICATION_KINDS = [
  'reaction',
  'retrino',
  'reply',
  'follow',
  'mention',
] as const;
export type RookerNotificationKind = (typeof ROOKER_NOTIFICATION_KINDS)[number];

export const rookerNotificationRefs = mysqlTable(
  'rotom_rooker_notification_refs',
  {
    notificationId: int('notification_id').primaryKey(),
    kind: mysqlEnum('kind', ROOKER_NOTIFICATION_KINDS).notNull(),
    actorUuid: char('actor_uuid', { length: 36 }).notNull(),
    postId: int('post_id'),
  },
  (t) => ({
    lookupIdx: index('rrnr_lookup_idx').on(t.actorUuid, t.kind, t.postId),
    notificationFk: foreignKey({
      columns: [t.notificationId],
      foreignColumns: [rotomNotifications.id],
      name: 'rrnr_notification_fk',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    actorFk: foreignKey({
      columns: [t.actorUuid],
      foreignColumns: [rotomUsers.uuid],
      name: 'rrnr_actor_fk',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    postFk: foreignKey({
      columns: [t.postId],
      foreignColumns: [rookerPosts.id],
      name: 'rrnr_post_fk',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type RookerNotificationRef = typeof rookerNotificationRefs.$inferSelect;
