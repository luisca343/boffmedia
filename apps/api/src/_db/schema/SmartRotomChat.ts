import {
  char,
  boolean,
  foreignKey,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/mysql-core';
import { rotomUsers } from './SmartRotom';

export const rotomChats = mysqlTable('rotom_chats', {
  id: int('id').primaryKey().autoincrement(),
  type: int('type').notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  description: varchar('description', { length: 255 }).notNull(),
  image: varchar('image', { length: 255 }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
});

export type RotomChat = typeof rotomChats.$inferSelect;

/** Roles inside a chat; only type-3 groups use 'admin' (the creator, then whoever an admin promotes). */
export const CHAT_MEMBER_ROLES = ['member', 'admin'] as const;
export type ChatMemberRole = (typeof CHAT_MEMBER_ROLES)[number];

export const rotomChatMembers = mysqlTable(
  'rotom_chat_members',
  {
    chatId: int('chat_id')
      .notNull()
      .references(() => rotomChats.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    uuid: char('uuid', { length: 36 })
      .notNull()
      .references(() => rotomUsers.uuid, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    pinned: boolean('pinned').notNull().default(false),
    muted: boolean('muted').notNull().default(false),
    role: mysqlEnum('role', CHAT_MEMBER_ROLES).notNull().default('member'),
  },
  // One membership row per (chat, user) — same discipline the message reads got
  // in 0033, which this table shipped without (migration 0036).
  (table) => ({
    pk: primaryKey({ columns: [table.chatId, table.uuid] }),
  }),
);

export type RotomChatMember = typeof rotomChatMembers.$inferSelect;

export const rotomChatMessages = mysqlTable(
  'rotom_chat_messages',
  {
    id: int('id').primaryKey().autoincrement(),
    chatId: int('chat_id')
      .notNull()
      .references(() => rotomChats.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    senderUUID: char('sender_uuid', { length: 36 })
      .notNull()
      .references(() => rotomUsers.uuid, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    content: text('content').notNull(),
    type: varchar('type', { length: 255 }).default('text'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    // Reply pointer to another message of the same chat. Deliberately NO foreign
    // key (db-naming exception, plan C2): a self-FK would have to be SET NULL on
    // delete, after which the reply could no longer tell it was a reply. A
    // dangling id is harmless: the LEFT JOIN finds nothing and the quote reads
    // «Mensaje eliminado». Same-chat membership is checked in MessageService.
    replyToId: int('reply_to_id'),
    // Set only by an edit; null = never edited. Not onUpdateNow, so it cannot
    // move for any other reason.
    editedAt: timestamp('edited_at'),
  },
  // Keyset pagination reads one chat newest-first (`WHERE chat_id = ?
  // AND id < ? ORDER BY id DESC LIMIT n`). With only the chat_id foreign-key
  // index MySQL matched the chat and then filesorted the whole conversation to
  // find the newest page; the composite lets it walk the index backwards and
  // stop after `n` rows.
  (table) => ({
    chatMessageKeysetIdx: index('rcm_chat_id_idx').on(table.chatId, table.id),
    replyToIdx: index('rcm_reply_to_idx').on(table.replyToId),
  }),
);

export type RotomChatMessage = typeof rotomChatMessages.$inferSelect;

export const rotomChatMessageReads = mysqlTable(
  'rotom_chat_message_reads',
  {
    messageId: int('message_id')
      .notNull()
      .references(() => rotomChatMessages.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    uuid: char('uuid', { length: 36 })
      .notNull()
      .references(() => rotomUsers.uuid, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
  },
  // The composite PK is what makes marking a chat read idempotent: the bulk
  // insert relies on ON DUPLICATE KEY to absorb concurrent tabs/retries.
  (table) => ({
    pk: primaryKey({ columns: [table.messageId, table.uuid] }),
  }),
);

export type RotomChatMessageRead = typeof rotomChatMessageReads.$inferSelect;

export const rotomChatMessageReactions = mysqlTable(
  'rotom_chat_message_reactions',
  {
    // Named explicitly: the auto-generated name is 65 chars, over MySQL's limit.
    messageId: int('message_id').notNull(),
    uuid: char('uuid', { length: 36 })
      .notNull()
      .references(() => rotomUsers.uuid, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    emoji: varchar('emoji', { length: 32 }).notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.messageId, table.uuid, table.emoji] }),
    messageFk: foreignKey({
      name: 'rcmr_message_fk',
      columns: [table.messageId],
      foreignColumns: [rotomChatMessages.id],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type RotomChatMessageReaction =
  typeof rotomChatMessageReactions.$inferSelect;

// SL3: one row per (blocker, blocked). The block stops the blocked player from
// opening a DM with the blocker, writing in an existing DM and adding the
// blocker to a group; it does NOT hide presence or group messages (plan Q6).
export const rotomChatBlocks = mysqlTable(
  'rotom_chat_blocks',
  {
    blockerUuid: char('blocker_uuid', { length: 36 }).notNull(),
    blockedUuid: char('blocked_uuid', { length: 36 }).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  // Constraint names are explicit: the generated ones exceed MySQL's 64-char limit.
  (table) => ({
    pk: primaryKey({
      name: 'rcb_pk',
      columns: [table.blockerUuid, table.blockedUuid],
    }),
    blockerFk: foreignKey({
      name: 'rcb_blocker_fk',
      columns: [table.blockerUuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    blockedFk: foreignKey({
      name: 'rcb_blocked_fk',
      columns: [table.blockedUuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    blockedIdx: index('rcb_blocked_idx').on(table.blockedUuid),
  }),
);

export type RotomChatBlock = typeof rotomChatBlocks.$inferSelect;

// SL6: one answer per (Quedada message, player). A row is written when a member
// presses Voy or No puedo; pressing the same answer again deletes it. The
// proposer is stored as 'yes' when the card is posted.
export const MEET_ANSWERS = ['yes', 'no'] as const;
export type MeetAnswer = (typeof MEET_ANSWERS)[number];

export const rotomChatMeetAnswers = mysqlTable(
  'rotom_chat_meet_answers',
  {
    messageId: int('message_id').notNull(),
    uuid: char('uuid', { length: 36 }).notNull(),
    answer: mysqlEnum('answer', MEET_ANSWERS).notNull(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  // Constraint names are explicit: the generated ones exceed MySQL's 64-char limit.
  (table) => ({
    pk: primaryKey({
      name: 'rcma_pk',
      columns: [table.messageId, table.uuid],
    }),
    messageFk: foreignKey({
      name: 'rcma_message_fk',
      columns: [table.messageId],
      foreignColumns: [rotomChatMessages.id],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    uuidFk: foreignKey({
      name: 'rcma_uuid_fk',
      columns: [table.uuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type RotomChatMeetAnswer = typeof rotomChatMeetAnswers.$inferSelect;
