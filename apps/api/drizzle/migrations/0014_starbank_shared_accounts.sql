-- Starbank «Cartera» SL4: shared accounts (S6). Three changes, all additive, no data deleted:
--   * rotom_starbank_user_accounts.role + daily_limit  (who is Titular / Miembro, and a Miembro's limit)
--   * rotom_starbank_account_invites                   (one invitation row per account + player)
--   * rotom_starbank_transactions.actor_uuid           (who pressed the button; NULL for the server)
-- APPLY AFTER 0013 (starbank_account_archived_at).
--
-- EXISTING LINKS BECOME 'TITULAR' WITHOUT AN UPDATE: ADD COLUMN ... NOT NULL DEFAULT 'TITULAR'
-- fills every row that exists. Before this change a link meant "the creator's own account"
-- (SELECT account_id FROM rotom_starbank_user_accounts GROUP BY account_id HAVING COUNT(*) > 1
-- returned nothing), so every existing row really is the Titular. daily_limit stays NULL (no
-- limit) for them. actor_uuid stays NULL for every existing ledger row.
--
-- MySQL DDL is not transactional: statements run in order and a failure part-way leaves the
-- earlier ones applied. To retry after a partial run, undo what landed with
-- drizzle/rollback/0014_starbank_shared_accounts.down.sql (its DROPs are guarded) and rerun.
--
-- PRE-CHECK (run first; all three must return 0 rows):
--   -- 1. no account is linked to more than one player yet (otherwise 'TITULAR' would be wrong)
--   SELECT account_id, COUNT(*) AS links FROM rotom_starbank_user_accounts
--    GROUP BY account_id HAVING COUNT(*) > 1;
--   -- 2. none of the new columns/table exists yet
--   SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND (
--      (TABLE_NAME = 'rotom_starbank_user_accounts' AND COLUMN_NAME IN ('role', 'daily_limit')) OR
--      (TABLE_NAME = 'rotom_starbank_transactions' AND COLUMN_NAME = 'actor_uuid'));
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_starbank_account_invites';
-- COLLATION CHECK (the two uuid FKs need the same type/collation as rotom_users.uuid; expect
-- char(36) and the table default, utf8mb4, on both sides):
--   SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, COLLATION_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND COLUMN_NAME IN ('uuid', 'invitee_uuid', 'inviter_uuid')
--      AND TABLE_NAME IN ('rotom_users', 'rotom_starbank_user_accounts');
CREATE TABLE `rotom_starbank_account_invites` (
	`id` int AUTO_INCREMENT NOT NULL,
	`account_id` int NOT NULL,
	`invitee_uuid` char(36) NOT NULL,
	`inviter_uuid` char(36) NOT NULL,
	`daily_limit` bigint NOT NULL,
	`status` enum('pending','accepted','declined') NOT NULL DEFAULT 'pending',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`resolved_at` timestamp DEFAULT NULL,
	CONSTRAINT `rotom_starbank_account_invites_id` PRIMARY KEY(`id`),
	CONSTRAINT `sb_invite_account_invitee_uq` UNIQUE(`account_id`,`invitee_uuid`)
);
--> statement-breakpoint
ALTER TABLE `rotom_starbank_transactions` ADD `actor_uuid` char(36) DEFAULT NULL;--> statement-breakpoint
ALTER TABLE `rotom_starbank_user_accounts` ADD `role` enum('TITULAR','MIEMBRO') DEFAULT 'TITULAR' NOT NULL;--> statement-breakpoint
ALTER TABLE `rotom_starbank_user_accounts` ADD `daily_limit` bigint DEFAULT NULL;--> statement-breakpoint
ALTER TABLE `rotom_starbank_account_invites` ADD CONSTRAINT `sb_invite_account_fk` FOREIGN KEY (`account_id`) REFERENCES `rotom_starbank_accounts`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_starbank_account_invites` ADD CONSTRAINT `sb_invite_invitee_fk` FOREIGN KEY (`invitee_uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_starbank_account_invites` ADD CONSTRAINT `sb_invite_inviter_fk` FOREIGN KEY (`inviter_uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `sb_invite_invitee_status_idx` ON `rotom_starbank_account_invites` (`invitee_uuid`,`status`);
