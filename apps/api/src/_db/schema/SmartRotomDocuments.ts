import { sql } from 'drizzle-orm';
import {
  boolean,
  AnyMySqlColumn,
  char,
  foreignKey,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';
import { rotomUsers } from './SmartRotom';
import { boffMediaUsers } from './BoffMedia';

// Note organization: folders form a self-referential tree per owner (uuid).
// Defined before rotomDocuments so its folderId FK can reference it.
export const rotomNoteFolders = mysqlTable('rotom_note_folders', {
  id: int('id').primaryKey().autoincrement(),
  uuid: char('uuid', { length: 36 })
    .notNull()
    .references(() => rotomUsers.uuid, {
      onDelete: 'cascade',
      onUpdate: 'cascade',
    }),
  name: varchar('name', { length: 255 }).notNull(),
  // semantic palette key: primary | secondary | accent | success | warning | error | info
  color: varchar('color', { length: 32 }).notNull().default('primary'),
  parentId: int('parent_id').references(
    (): AnyMySqlColumn => rotomNoteFolders.id,
    { onDelete: 'set null', onUpdate: 'cascade' },
  ),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
});

export type RotomNoteFolder = typeof rotomNoteFolders.$inferSelect;

export const rotomDocuments = mysqlTable(
  'rotom_documents',
  {
    id: int('id').primaryKey().autoincrement(),
    title: varchar('title', { length: 255 }).notNull(),
    type: int('type').notNull(),
    content: text('content').notNull(),
    // 0 = private, 1 = public. A real column: the DTOs and repository read it,
    // and writing it through `as any` with no backing column silently drops it.
    public: boolean('public').notNull().default(false),
    pinned: boolean('pinned').notNull().default(false),
    folderId: int('folder_id').references(() => rotomNoteFolders.id, {
      onDelete: 'set null',
      onUpdate: 'cascade',
    }),
    // Soft-delete: NULL = live, timestamp = in trash.
    deletedAt: timestamp('deleted_at'),
    // Unguessable public-link token (crypto.randomBytes(32) base64url); NULL =
    // no public link. Unique so a token resolves to exactly one note.
    publicToken: varchar('public_token', { length: 64 }),
    // Edit turn (Notas Rotulador SL3): the holder who may type right now and
    // when the turn lapses. Both NULL = nobody holds the turn.
    turnUuid: char('turn_uuid', { length: 36 }),
    turnExpiresAt: timestamp('turn_expires_at').default(sql`NULL`),
    // Bumped on every content/title save; a PUT carrying an older
    // baseRevision is a stale copy and answers 409.
    revision: int('revision').notNull().default(0),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (t) => ({
    publicTokenUq: uniqueIndex('rd_public_token_uq').on(t.publicToken),
    turnFk: foreignKey({
      name: 'rd_turn_uuid_fk',
      columns: [t.turnUuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('set null')
      .onUpdate('cascade'),
  }),
);

export type RotomDocument = typeof rotomDocuments.$inferSelect;

export const NOTE_HOLDER_ROLES = ['owner', 'editor', 'viewer'] as const;
export type NoteHolderRole = (typeof NOTE_HOLDER_ROLES)[number];

export const rotomUserDocuments = mysqlTable(
  'rotom_user_documents',
  {
    uuid: char('uuid', { length: 36 })
      .notNull()
      .references(() => rotomUsers.uuid, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    documentId: int('document_id')
      .notNull()
      .references(() => rotomDocuments.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    // owner = created the note (delete, purge, share, public link, folder/pin);
    // editor = title/content; viewer = read only. The default is the least
    // surprising for rows written before roles existed (see the backfill).
    role: mysqlEnum('role', NOTE_HOLDER_ROLES).notNull().default('editor'),
  },
  // One access row per (user, document) — shipped without a PK (migration 0036).
  (table) => ({
    pk: primaryKey({ columns: [table.uuid, table.documentId] }),
  }),
);

export type RotomUserDocument = typeof rotomUserDocuments.$inferSelect;

// Per-owner tags, linked many-to-many to documents.
export const rotomNoteTags = mysqlTable('rotom_note_tags', {
  id: int('id').primaryKey().autoincrement(),
  uuid: char('uuid', { length: 36 })
    .notNull()
    .references(() => rotomUsers.uuid, {
      onDelete: 'cascade',
      onUpdate: 'cascade',
    }),
  label: varchar('label', { length: 64 }).notNull(),
  color: varchar('color', { length: 32 }).notNull().default('primary'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export type RotomNoteTag = typeof rotomNoteTags.$inferSelect;

export const rotomNoteTagLinks = mysqlTable(
  'rotom_note_tag_links',
  {
    documentId: int('document_id')
      .notNull()
      .references(() => rotomDocuments.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    tagId: int('tag_id')
      .notNull()
      .references(() => rotomNoteTags.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
  },
  // A tag applies to a document once — shipped without a PK (migration 0036).
  (table) => ({
    pk: primaryKey({ columns: [table.documentId, table.tagId] }),
  }),
);

export type RotomNoteTagLink = typeof rotomNoteTagLinks.$inferSelect;

// Version history: one row snapshotted per save.
export const rotomNoteVersions = mysqlTable('rotom_note_versions', {
  id: int('id').primaryKey().autoincrement(),
  documentId: int('document_id')
    .notNull()
    .references(() => rotomDocuments.id, {
      onDelete: 'cascade',
      onUpdate: 'cascade',
    }),
  label: varchar('label', { length: 255 }),
  content: text('content').notNull(),
  authorUuid: char('author_uuid', { length: 36 }),
  words: int('words').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export type RotomNoteVersion = typeof rotomNoteVersions.$inferSelect;

// Own templates (Notas Rotulador SL5): per player, never shared. Content is
// sanitised HTML, same cap as a note body.
export const rotomNoteTemplates = mysqlTable(
  'rotom_note_templates',
  {
    id: int('id').primaryKey().autoincrement(),
    uuid: char('uuid', { length: 36 })
      .notNull()
      .references(() => rotomUsers.uuid, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    name: varchar('name', { length: 255 }).notNull(),
    content: text('content').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (t) => ({
    uuidIdx: index('rotom_note_templates_uuid_idx').on(t.uuid),
  }),
);

export type RotomNoteTemplate = typeof rotomNoteTemplates.$inferSelect;

// Quick captures (Notas Rotulador SL6): per player inbox ("Bandeja"). A capture
// is not a note: no title, no folder, no sharing. It is turned into a note,
// appended to one, or discarded, and then the row is gone.
export const NOTE_CAPTURE_SOURCES = ['web', 'juego'] as const;
export type NoteCaptureSource = (typeof NOTE_CAPTURE_SOURCES)[number];

export const rotomNoteCaptures = mysqlTable(
  'rotom_note_captures',
  {
    id: int('id').primaryKey().autoincrement(),
    uuid: char('uuid', { length: 36 })
      .notNull()
      .references(() => rotomUsers.uuid, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    text: varchar('text', { length: 2000 }).notNull(),
    source: mysqlEnum('source', NOTE_CAPTURE_SOURCES).notNull().default('web'),
    // Player position when captured in game; all NULL for a web capture.
    x: int('x'),
    y: int('y'),
    z: int('z'),
    dimension: varchar('dimension', { length: 64 }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => ({
    uuidCreatedIdx: index('rotom_note_captures_uuid_created_idx').on(
      t.uuid,
      t.createdAt,
    ),
  }),
);

export type RotomNoteCapture = typeof rotomNoteCaptures.$inferSelect;

// The five Furret Today sections (spec RF-47). The column is an enum of these
// slugs; the old free-text category is kept in `categoryLegacy` until a later
// cleanup migration drops it.
export const NEWS_SECTIONS = [
  'servidor',
  'torneos',
  'comunidad',
  'guias',
  'opinion',
] as const;
export type NewsSection = (typeof NEWS_SECTIONS)[number];

export const rotomNews = mysqlTable(
  'rotom_news',
  {
    id: int('id').primaryKey().autoincrement(),
    title: varchar('title', { length: 255 }).notNull(),
    subtitle: varchar('subtitle', { length: 255 }),
    category: mysqlEnum('category', NEWS_SECTIONS)
      .notNull()
      .default('servidor'),
    // Pre-section free text, kept for the down script. Never read by the
    // repository. Dropped in SL7's rotom_news migration (OQ-2).
    categoryLegacy: varchar('category_legacy', { length: 255 }),
    // Cover art: big figure + what it counts (e.g. "42" / "jugadores").
    coverFigure: varchar('cover_figure', { length: 8 }),
    coverLabel: varchar('cover_label', { length: 40 }),
    // How many words of the title get the big treatment; null = automatic.
    bigWords: smallint('big_words', { unsigned: true }),
    exclusive: boolean('exclusive').notNull().default(false),
    // «Furret apunta» aside and the optional event box (day, hour, facts).
    aside: varchar('aside', { length: 280 }),
    eventAt: timestamp('event_at').default(sql`NULL`),
    eventFacts: varchar('event_facts', { length: 120 }),
    subcategory: varchar('subcategory', { length: 255 }),
    published: boolean('published').notNull().default(false),
    featured: boolean('featured').notNull().default(false),
    content: text('content').notNull(),
    buttonText: varchar('button_text', { length: 255 }),
    imageUrl: varchar('image_url', { length: 255 }),
    // Editorial byline. `authorRole` is the masthead role ("Editora de comunidad");
    // the editorial board is derived by grouping news on this pair, not stored.
    author: varchar('author', { length: 255 }),
    authorRole: varchar('author_role', { length: 255 }),
    // Magazine issue number. The back-issue archive is derived by grouping on it.
    issue: int('issue'),
    claps: int('claps').notNull().default(0),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  // The public feed is always "published, newest first"; the front page adds
  // `featured`. Both were full scans.
  (t) => ({
    publishedIdx: index('rotom_news_published_idx').on(
      t.published,
      t.createdAt,
    ),
    featuredIdx: index('rotom_news_featured_idx').on(t.featured, t.createdAt),
  }),
);

export type RotomNews = typeof rotomNews.$inferSelect;

// Reader comments ("viñetas de lectores") on a news article.
export const rotomNewsComments = mysqlTable(
  'rotom_news_comments',
  {
    id: int('id').primaryKey().autoincrement(),
    newsId: int('news_id')
      .notNull()
      .references(() => rotomNews.id, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    uuid: char('uuid', { length: 36 })
      .notNull()
      .references(() => rotomUsers.uuid, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    body: varchar('body', { length: 500 }).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    // Staff hide a comment instead of deleting it: hidden_at set = readers do not
    // see it, staff do (dimmed). hidden_by_user_id is the staff account.
    hiddenAt: timestamp('hidden_at').default(sql`NULL`),
    hiddenByUserId: int('hidden_by_user_id'),
  },
  (t) => ({
    newsHiddenIdx: index('rnc_news_hidden_idx').on(t.newsId, t.hiddenAt),
    hiddenByFk: foreignKey({
      name: 'rnc_hidden_by_fk',
      columns: [t.hiddenByUserId],
      foreignColumns: [boffMediaUsers.id],
    })
      .onDelete('set null')
      .onUpdate('cascade'),
  }),
);

export type RotomNewsComment = typeof rotomNewsComments.$inferSelect;

export interface FurretQuizStored {
  questions: { text: string; options: string[] }[];
  results: { letter: 'a' | 'b' | 'c'; title: string; text: string }[];
}

// One row per magazine issue that holds issue-level data. Issues themselves are
// still derived by grouping rotom_news on `issue`; a row only exists once staff
// save something for that number (the weekly poll first).
export const rotomNewsIssues = mysqlTable('rotom_news_issues', {
  // The issue number, same value as rotom_news.issue. Not auto-increment.
  issue: int('issue').primaryKey(),
  pollQuestion: varchar('poll_question', { length: 160 }),
  // 2-4 option labels, read and written whole.
  pollOptions: json('poll_options').$type<string[]>(),
  pollClosesAt: timestamp('poll_closes_at').default(sql`NULL`),
  pollOpen: boolean('poll_open').notNull().default(false),
  // «Breve»: one short server notice per issue, shown in the server feed and the
  // ticker. Both null = no breve.
  briefTitle: varchar('brief_title', { length: 48 }),
  briefWhen: varchar('brief_when', { length: 14 }),
  // «Póster central»: image (an /uploads path or https URL) + caption. Null
  // image = no poster.
  posterImageUrl: varchar('poster_image_url', { length: 255 }),
  posterCaption: varchar('poster_caption', { length: 120 }),
  // «Test»: 3 questions x 3 options + 3 results, read and written whole.
  quizTitle: varchar('quiz_title', { length: 80 }),
  quiz: json('quiz').$type<FurretQuizStored>(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
});

export type RotomNewsIssue = typeof rotomNewsIssues.$inferSelect;

// One vote per player per issue (the composite PK is the guarantee). `option`
// is the index into rotomNewsIssues.pollOptions.
export const rotomNewsIssueVotes = mysqlTable(
  'rotom_news_issue_votes',
  {
    issue: int('issue').notNull(),
    userUuid: char('user_uuid', { length: 36 }).notNull(),
    option: smallint('option', { unsigned: true }).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (t) => ({
    pk: primaryKey({ name: 'rniv_pk', columns: [t.issue, t.userUuid] }),
    issueOptionIdx: index('rniv_issue_option_idx').on(t.issue, t.option),
    issueFk: foreignKey({
      name: 'rniv_issue_fk',
      columns: [t.issue],
      foreignColumns: [rotomNewsIssues.issue],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    userFk: foreignKey({
      name: 'rniv_user_fk',
      columns: [t.userUuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type RotomNewsIssueVote = typeof rotomNewsIssueVotes.$inferSelect;

// Reader submissions to Furret Today: a photo (kind foto, with an image) or a
// letter (kind carta, with text). One of each per player per issue while it is
// pending, finalist, winner or published; `dropped` frees the slot. No FK to
// rotom_news_issues on purpose: submissions work before an issue row exists.
export const SUBMISSION_KINDS = ['foto', 'carta'] as const;
export type SubmissionKind = (typeof SUBMISSION_KINDS)[number];
export const SUBMISSION_STATUSES = [
  'pending',
  'finalist',
  'winner',
  'published',
  'dropped',
] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const rotomNewsSubmissions = mysqlTable(
  'rotom_news_submissions',
  {
    id: int('id').primaryKey().autoincrement(),
    issue: int('issue').notNull(),
    kind: mysqlEnum('kind', SUBMISSION_KINDS).notNull(),
    userUuid: char('user_uuid', { length: 36 }).notNull(),
    // Public path under /uploads/furret; only for kind foto.
    imageUrl: varchar('image_url', { length: 255 }),
    // Photo caption (<=120) or letter text (<=300).
    text: varchar('text', { length: 300 }),
    // Furret's answer to a letter (<=160).
    reply: varchar('reply', { length: 160 }),
    status: mysqlEnum('status', SUBMISSION_STATUSES)
      .notNull()
      .default('pending'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow().onUpdateNow(),
  },
  (t) => ({
    issueKindStatusIdx: index('rns_issue_kind_status_idx').on(
      t.issue,
      t.kind,
      t.status,
    ),
    userIssueKindIdx: index('rns_user_issue_kind_idx').on(
      t.userUuid,
      t.issue,
      t.kind,
    ),
    userFk: foreignKey({
      name: 'rns_user_fk',
      columns: [t.userUuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type RotomNewsSubmission = typeof rotomNewsSubmissions.$inferSelect;

export const rotomNewsletterSubscribers = mysqlTable(
  'rotom_newsletter_subscribers',
  {
    id: int('id').primaryKey().autoincrement(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
);

export type RotomNewsletterSubscriber =
  typeof rotomNewsletterSubscribers.$inferSelect;
