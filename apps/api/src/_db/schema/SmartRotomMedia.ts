import {
  boolean,
  char,
  foreignKey,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';
import { boffMediaUsers } from './BoffMedia';
import { rotomUsers } from './SmartRotom';

export const MEDIA_PROVIDERS = ['youtube', 'twitch'] as const;
export const MEDIA_SOURCE_TYPES = ['channel', 'playlist'] as const;
export const MEDIA_SOURCE_KINDS = ['replays', 'guides', 'creator'] as const;
export const MEDIA_SAVED_KINDS = ['later', 'liked'] as const;
export const MEDIA_ITEM_KINDS = ['video', 'stream', 'clip'] as const;

/**
 * The curated half of the MewTube / MewTwitch server set (RF-24): channels and
 * playlists a WINGULL2_ADMIN allowed. Only ids are stored; titles and thumbnails
 * always come from the upstream API. Twitch rows are channels of kind
 * 'creator' only.
 */
export const rotomMediaSources = mysqlTable(
  'rotom_media_sources',
  {
    id: int('id').primaryKey().autoincrement(),
    provider: mysqlEnum('provider', MEDIA_PROVIDERS).notNull(),
    sourceType: mysqlEnum('source_type', MEDIA_SOURCE_TYPES).notNull(),
    // UC.. channel id, PL.. playlist id, or the numeric Twitch user id.
    externalId: varchar('external_id', { length: 64 }).notNull(),
    kind: mysqlEnum('kind', MEDIA_SOURCE_KINDS).notNull(),
    // YouTube playlist read for videos: the playlist itself, or the channel's
    // uploads playlist. NULL for twitch.
    feedPlaylistId: varchar('feed_playlist_id', { length: 64 }),
    // Boffmedia account of the admin; int per db-naming (admins may have no mcUuid).
    createdBy: int('created_by'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => ({
    externalUq: uniqueIndex('rotom_media_sources_external_uq').on(
      t.provider,
      t.sourceType,
      t.externalId,
    ),
    createdByFk: foreignKey({
      name: 'rmsrc_created_by_fk',
      columns: [t.createdBy],
      foreignColumns: [boffMediaUsers.id],
    }).onDelete('set null'),
  }),
);

export type MediaSource = typeof rotomMediaSources.$inferSelect;
export type NewMediaSource = typeof rotomMediaSources.$inferInsert;

/**
 * Boffmedia-side follows (RF-28/RF-33), one row per player and channel.
 */
export const rotomMediaFollows = mysqlTable(
  'rotom_media_follows',
  {
    id: int('id').primaryKey().autoincrement(),
    uuid: char('uuid', { length: 36 }).notNull(),
    provider: mysqlEnum('provider', MEDIA_PROVIDERS).notNull(),
    // YouTube UC + 22 chars, or the numeric Twitch user id.
    channelId: varchar('channel_id', { length: 32 }).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => ({
    ownerChannelUq: uniqueIndex('rmf_owner_channel_uq').on(
      t.uuid,
      t.provider,
      t.channelId,
    ),
    uuidFk: foreignKey({
      name: 'rmf_uuid_fk',
      columns: [t.uuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type MediaFollow = typeof rotomMediaFollows.$inferSelect;
export type NewMediaFollow = typeof rotomMediaFollows.$inferInsert;

/** Watch later and likes (RF-29). MewTube only, so no provider column. */
export const rotomMediaSavedVideos = mysqlTable(
  'rotom_media_saved_videos',
  {
    id: int('id').primaryKey().autoincrement(),
    uuid: char('uuid', { length: 36 }).notNull(),
    kind: mysqlEnum('kind', MEDIA_SAVED_KINDS).notNull(),
    videoId: char('video_id', { length: 11 }).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => ({
    ownerKindVideoUq: uniqueIndex('rmsv_owner_kind_video_uq').on(
      t.uuid,
      t.kind,
      t.videoId,
    ),
    ownerKindCreatedIdx: index('rmsv_owner_kind_created_idx').on(
      t.uuid,
      t.kind,
      t.createdAt,
    ),
    uuidFk: foreignKey({
      name: 'rmsv_uuid_fk',
      columns: [t.uuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type MediaSavedVideo = typeof rotomMediaSavedVideos.$inferSelect;
export type NewMediaSavedVideo = typeof rotomMediaSavedVideos.$inferInsert;

/**
 * Watch history (RF-30..RF-32, RF-34): one row per player and item.
 * created_at is the first watch, updated_at the last one.
 */
export const rotomMediaHistory = mysqlTable(
  'rotom_media_history',
  {
    id: int('id').primaryKey().autoincrement(),
    uuid: char('uuid', { length: 36 }).notNull(),
    provider: mysqlEnum('provider', MEDIA_PROVIDERS).notNull(),
    itemKind: mysqlEnum('item_kind', MEDIA_ITEM_KINDS).notNull(),
    itemId: varchar('item_id', { length: 128 }).notNull(),
    positionSec: int('position_sec'),
    durationSec: int('duration_sec'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (t) => ({
    ownerItemUq: uniqueIndex('rmh_owner_item_uq').on(
      t.uuid,
      t.provider,
      t.itemKind,
      t.itemId,
    ),
    ownerUpdatedIdx: index('rmh_owner_updated_idx').on(t.uuid, t.updatedAt),
    // Serves the 7-day ranking scan.
    itemUpdatedIdx: index('rmh_item_updated_idx').on(
      t.provider,
      t.itemKind,
      t.updatedAt,
    ),
    uuidFk: foreignKey({
      name: 'rmh_uuid_fk',
      columns: [t.uuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type MediaHistoryEntry = typeof rotomMediaHistory.$inferSelect;
export type NewMediaHistoryEntry = typeof rotomMediaHistory.$inferInsert;

/** Per-player media switches (RF-31 pause). No row = defaults. */
export const rotomMediaSettings = mysqlTable(
  'rotom_media_settings',
  {
    uuid: char('uuid', { length: 36 }).primaryKey(),
    historyPaused: boolean('history_paused').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (t) => ({
    uuidFk: foreignKey({
      name: 'rmset_uuid_fk',
      columns: [t.uuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type MediaSettings = typeof rotomMediaSettings.$inferSelect;
export type NewMediaSettings = typeof rotomMediaSettings.$inferInsert;
