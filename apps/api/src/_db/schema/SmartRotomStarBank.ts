import { sql } from 'drizzle-orm';
import {
  char,
  mysqlEnum,
  uniqueIndex,
  bigint,
  index,
  foreignKey,
  int,
  mysqlTable,
  primaryKey,
  timestamp,
  varchar,
} from 'drizzle-orm/mysql-core';
import { rotomUsers } from './SmartRotom';

// The closed set of account kinds. Mirrored by `AccountType`
// (api/smartrotom/starbank/enums/account-type.enum.ts), which documents what each
// one means and carries a compile-time assertion that the two stay in step.
export const STARBANK_ACCOUNT_TYPES = [
  'MAIN',
  'SECONDARY',
  'SYSTEM',
  'GOVERNMENT',
  'MARKET',
  'SERVICE',
] as const;

export const starBankAccounts = mysqlTable(
  'rotom_starbank_accounts',
  {
    id: int('id').primaryKey().autoincrement(),
    name: varchar('name', { length: 32 }).notNull(),
    // notNull: a NULL balance makes every sum, transfer guard and reconciliation
    // over it NULL rather than wrong-but-visible (migration 0036).
    balance: bigint('balance', { mode: 'number' }).notNull().default(0),
    type: mysqlEnum('type', STARBANK_ACCOUNT_TYPES).notNull(),
    image: varchar('image', { length: 255 }),
    // The owner's uuid for MAIN/SECONDARY accounts, '' for house accounts. It is
    // only the scope of the name-uniqueness rule below: not an FK on purpose ('' is
    // a sentinel) and not the ownership source, which stays rotom_starbank_user_accounts.
    nameScope: char('name_scope', { length: 36 }).notNull().default(''),
    // Set when the owner archives a SECONDARY account (its balance was swept to MAIN in the
    // same transaction). NULL = live. An archived account keeps its row, its ledger history
    // and its name (the name_scope unique still covers it, so the name stays reserved).
    archivedAt: timestamp('archived_at', { mode: 'date' }).default(sql`NULL`),
  },
  // A unique `(name_scope, type, name)` does two jobs. House accounts
  // (src/seed/house-accounts.ts) all carry scope '', so `(type, name)` stays
  // unique for them exactly as before: every house-account insert is idempotent
  // by construction, with one SERVICE row per service name. Player accounts carry
  // their owner's uuid, so two players may both own 'Ahorros' while one player
  // cannot own it twice (case-insensitive through the column collation). An
  // application-level `WHERE NOT EXISTS` races and cannot be trusted.
  // The plain `type` index serves the lookups that resolve a house account on
  // every transfer.
  (t) => ({
    scopeTypeNameUq: uniqueIndex('starbank_accounts_scope_type_name_uq').on(
      t.nameScope,
      t.type,
      t.name,
    ),
    typeIdx: index('starbank_accounts_type_idx').on(t.type),
  }),
);

export type StarBankAccount = typeof starBankAccounts.$inferSelect;

export const starBankTransactions = mysqlTable(
  'rotom_starbank_transactions',
  {
    id: int('id').primaryKey().autoincrement(),
    // Were `from` / `to` — reserved words, and unqualified names for account
    // ids. Renamed in migration 0035.
    // Both FKs are named explicitly: the auto-generated names run 71-73 chars
    // and MySQL caps identifiers at 64, so they could never be created.
    fromAccountId: int('from_account_id').notNull(),
    toAccountId: int('to_account_id').notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    fromBalance: bigint('from_balance', { mode: 'number' }).notNull(),
    toBalance: bigint('to_balance', { mode: 'number' }).notNull(),
    // Column was named `concept` while the property said `reason`.
    reason: varchar('reason', { length: 255 }).notNull(),
    type: varchar('type', { length: 32 }).notNull(),
    // Was varchar(32): the money ledger's own timestamp was an unsortable,
    // unindexable, locale-dependent string. Converted in migration 0036.
    date: timestamp('date')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP()`),
    /**
     * Optional idempotency key, scoped to the paying account. NULL means "never
     * deduplicate", so an unkeyed transaction behaves exactly as before. A retry
     * with the same key receives the original transaction instead of moving money
     * a second time.     *
     * The UNIQUE below spans (actor, key), NOT the key alone. Scoped to the key
     * only, one caller's key would match another caller's row: the second user
     * would be handed back the FIRST user's record and their own operation would
     * silently never happen. A composite UNIQUE still permits many NULL keys,
     * because NULL never equals NULL in MySQL.
     */
    idempotencyKey: varchar('idempotency_key', { length: 255 }),
    /**
     * The player who pressed the button, for a transfer a person made from an account. NULL
     * for everything the server wrote (rewards, shop, fines, adjustments, the game server's
     * own calls) and for rows that predate shared accounts. Not an FK on purpose: the ledger
     * must outlive a deleted player. On a shared account it is what the daily limit counts and
     * what the statement shows as «por <jugador>».
     */
    actorUuid: char('actor_uuid', { length: 36 }).default(sql`NULL`),
  },
  (t) => ({
    dateIdx: index('sb_tx_date_idx').on(t.date),
    fromIdx: index('sb_tx_from_idx').on(t.fromAccountId, t.date),
    toIdx: index('sb_tx_to_idx').on(t.toAccountId, t.date),
    idempotencyUq: uniqueIndex('sb_tx_idempotency_uq').on(
      t.fromAccountId,
      t.idempotencyKey,
    ),
    fromFk: foreignKey({
      name: 'sb_tx_from_fk',
      columns: [t.fromAccountId],
      foreignColumns: [starBankAccounts.id],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    toFk: foreignKey({
      name: 'sb_tx_to_fk',
      columns: [t.toAccountId],
      foreignColumns: [starBankAccounts.id],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type StarBankTransaction = typeof starBankTransactions.$inferSelect;

// The two roles a link between a player and an account can carry. TITULAR is the one who
// created it (and whose uuid is the account's name_scope); MIEMBRO was invited and accepted.
export const STARBANK_ACCOUNT_ROLES = ['TITULAR', 'MIEMBRO'] as const;

export const starBankUserAccounts = mysqlTable(
  'rotom_starbank_user_accounts',
  {
    uuid: char('uuid', { length: 36 })
      .notNull()
      .references(() => rotomUsers.uuid, {
        onDelete: 'cascade',
        onUpdate: 'cascade',
      }),
    accountId: int('account_id').notNull(),
    // DEFAULT 'TITULAR': every link that existed before shared accounts is the creator's own.
    role: mysqlEnum('role', STARBANK_ACCOUNT_ROLES)
      .notNull()
      .default('TITULAR'),
    // What a MIEMBRO may move out of the account per day; NULL for a TITULAR (no limit).
    dailyLimit: bigint('daily_limit', { mode: 'number' }).default(sql`NULL`),
  },
  // One link per (user, account) — shipped without a PK (migration 0036).
  (t) => ({
    pk: primaryKey({ columns: [t.uuid, t.accountId] }),
    accountFk: foreignKey({
      name: 'sb_user_accounts_account_fk',
      columns: [t.accountId],
      foreignColumns: [starBankAccounts.id],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type StarBankUserAccount = typeof starBankUserAccounts.$inferSelect;

export const STARBANK_INVITE_STATUSES = [
  'pending',
  'accepted',
  'declined',
] as const;

/**
 * An invitation to share a SECONDARY account. ONE row per (account, invitee): inviting again
 * after a decline, or after the player was removed, reuses the row and sets it back to
 * 'pending', so the UNIQUE both rules out two open invitations and keeps the table small.
 * Accepting inserts the MIEMBRO link in the same transaction; nothing else ever creates one.
 */
export const starBankAccountInvites = mysqlTable(
  'rotom_starbank_account_invites',
  {
    id: int('id').primaryKey().autoincrement(),
    accountId: int('account_id').notNull(),
    inviteeUuid: char('invitee_uuid', { length: 36 }).notNull(),
    inviterUuid: char('inviter_uuid', { length: 36 }).notNull(),
    // The daily limit the member starts with once they accept.
    dailyLimit: bigint('daily_limit', { mode: 'number' }).default(sql`NULL`),
    status: mysqlEnum('status', STARBANK_INVITE_STATUSES)
      .notNull()
      .default('pending'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    resolvedAt: timestamp('resolved_at', { mode: 'date' }).default(sql`NULL`),
  },
  (t) => ({
    accountInviteeUq: uniqueIndex('sb_invite_account_invitee_uq').on(
      t.accountId,
      t.inviteeUuid,
    ),
    inviteeStatusIdx: index('sb_invite_invitee_status_idx').on(
      t.inviteeUuid,
      t.status,
    ),
    accountFk: foreignKey({
      name: 'sb_invite_account_fk',
      columns: [t.accountId],
      foreignColumns: [starBankAccounts.id],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    inviteeFk: foreignKey({
      name: 'sb_invite_invitee_fk',
      columns: [t.inviteeUuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    inviterFk: foreignKey({
      name: 'sb_invite_inviter_fk',
      columns: [t.inviterUuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type StarBankAccountInvite = typeof starBankAccountInvites.$inferSelect;

/**
 * A player the owner starred in the send-money picker («Favoritos»). `account_id` is the other
 * player's MAIN account, the same handle the recipients search hands out, so no uuid of theirs is
 * stored here. Private to the owner: nobody else reads this table, and the other player is never
 * told. One row per owner + account.
 */
export const starBankFavorites = mysqlTable(
  'rotom_starbank_favorites',
  {
    id: int('id').primaryKey().autoincrement(),
    ownerUuid: char('owner_uuid', { length: 36 }).notNull(),
    accountId: int('account_id').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => ({
    ownerAccountUq: uniqueIndex('sb_fav_owner_account_uq').on(
      t.ownerUuid,
      t.accountId,
    ),
    ownerFk: foreignKey({
      name: 'sb_fav_owner_fk',
      columns: [t.ownerUuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    accountFk: foreignKey({
      name: 'sb_fav_account_fk',
      columns: [t.accountId],
      foreignColumns: [starBankAccounts.id],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  }),
);

export type StarBankFavorite = typeof starBankFavorites.$inferSelect;

// The closed set of states a payment request can be in; pending is the only open one.
export const STARBANK_REQUEST_STATUSES = [
  'pending',
  'paid',
  'declined',
  'cancelled',
] as const;

/**
 * One row per PAYER of a request. «Pedir» creates one row; «Dividir» creates one per person
 * who owes a share, all sharing a `group_id` so the requester sees them as one expense. No
 * money moves on creation: paying a request is an ordinary ledger transfer committed in the
 * same transaction that flips `status` to 'paid' (`paid_tx_id` points at that ledger row).
 * Nothing expires: a pending row stays pending until it is paid, declined or cancelled.
 */
export const starBankPaymentRequests = mysqlTable(
  'rotom_starbank_payment_requests',
  {
    id: int('id').primaryKey().autoincrement(),
    groupId: char('group_id', { length: 36 }).notNull(),
    // The account the money lands on when the payer pays.
    requesterAccountId: int('requester_account_id').notNull(),
    payerUuid: char('payer_uuid', { length: 36 }).notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    concept: varchar('concept', { length: 255 }).notNull(),
    status: mysqlEnum('status', STARBANK_REQUEST_STATUSES)
      .notNull()
      .default('pending'),
    // The ledger row of the payment. Nullable: set only when status is 'paid'.
    paidTxId: int('paid_tx_id'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    resolvedAt: timestamp('resolved_at', { mode: 'date' }).default(sql`NULL`),
    // Last «Recordar»; the once-per-hour limit is read from here, no job involved.
    lastRemindedAt: timestamp('last_reminded_at', { mode: 'date' }).default(
      sql`NULL`,
    ),
  },
  (t) => ({
    payerStatusIdx: index('sb_req_payer_status_idx').on(t.payerUuid, t.status),
    requesterStatusIdx: index('sb_req_requester_status_idx').on(
      t.requesterAccountId,
      t.status,
    ),
    groupIdx: index('sb_req_group_idx').on(t.groupId),
    payerFk: foreignKey({
      name: 'sb_req_payer_fk',
      columns: [t.payerUuid],
      foreignColumns: [rotomUsers.uuid],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    requesterFk: foreignKey({
      name: 'sb_req_requester_fk',
      columns: [t.requesterAccountId],
      foreignColumns: [starBankAccounts.id],
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    paidTxFk: foreignKey({
      name: 'sb_req_paid_tx_fk',
      columns: [t.paidTxId],
      foreignColumns: [starBankTransactions.id],
    })
      .onDelete('set null')
      .onUpdate('cascade'),
  }),
);

export type StarBankPaymentRequest =
  typeof starBankPaymentRequests.$inferSelect;

// A refusal must survive retries too. No FK cascade: never reuse an old operation
// after deleting a ledger entry. A null decision exists only inside the writer.
export const starBankShopReceipts = mysqlTable('rotom_starbank_shop_receipts', {
  operationId: char('operation_id', { length: 36 }).primaryKey(),
  fingerprint: char('fingerprint', { length: 64 }).notNull(),
  decision: mysqlEnum('decision', ['accepted', 'rejected']),
  transactionId: int('transaction_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export type StarBankShopReceipt = typeof starBankShopReceipts.$inferSelect;

// Only charges carry chargeOrderId. Refunds carry the unique originalOperationId instead.
export const starBankVehicleReceipts = mysqlTable(
  'rotom_starbank_vehicle_receipts',
  {
    operationId: char('operation_id', { length: 36 }).primaryKey(),
    server: char('server', { length: 36 }).notNull(),
    chargeOrderId: char('charge_order_id', { length: 36 }),
    originalOperationId: char('original_operation_id', { length: 36 }),
    fingerprint: char('fingerprint', { length: 64 }).notNull(),
    payload: varchar('payload', { length: 1024 }).notNull(),
    playerAccount: int('player_account'),
    serviceAccount: int('service_account'),
    decision: mysqlEnum('decision', ['accepted', 'rejected', 'pending']),
    transactionId: int('transaction_id'),
    decidedAt: bigint('decided_at', { mode: 'number' }),
  },
  (t) => ({
    order: uniqueIndex('sb_vehicle_order').on(t.server, t.chargeOrderId),
    original: uniqueIndex('sb_vehicle_original').on(t.originalOperationId),
    transfer: uniqueIndex('sb_vehicle_transfer').on(t.transactionId),
  }),
);

export const starBankMarketReceipts = mysqlTable(
  'rotom_starbank_market_receipts',
  {
    operationId: char('operation_id', { length: 36 }).primaryKey(),
    server: char('server', { length: 36 }).notNull(),
    offerId: char('offer_id', { length: 36 }).notNull(),
    purchaseSource: char('purchase_source', { length: 36 }),
    retiredVin: char('retired_vin', { length: 36 }),
    terms: varchar('terms', { length: 1024 }).notNull(),
    receipt: varchar('receipt', { length: 1024 }),
  },
  (t) => ({
    source: uniqueIndex('market_source').on(t.server, t.purchaseSource),
    retirement: uniqueIndex('market_retirement').on(t.server, t.retiredVin),
    offer: uniqueIndex('market_offer').on(t.server, t.offerId),
  }),
);
