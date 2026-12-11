-- Starbank «Cartera» SL1: per-owner account names (S9) + player last-seen (S11).
-- Written by hand (drizzle-kit would emit DROP INDEX first); the snapshot is generated.
-- MySQL DDL is not transactional: statements run in order and a failure part-way leaves
-- the earlier ones applied. The new UNIQUE is created BEFORE the old one is dropped, so
-- there is never a window without a uniqueness rule.
--
-- PRE-CHECK (run first; must return 0 rows, otherwise STOP and ask: an account linked to
-- more than one user cannot have a single name_scope):
--   SELECT account_id FROM rotom_starbank_user_accounts GROUP BY account_id HAVING COUNT(*) > 1;
-- COLLATION CHECK (case-insensitive names rely on the column collation; expect *_ci):
--   SHOW CREATE TABLE rotom_starbank_accounts;
--   If `name` is case-sensitive, add: ALTER TABLE `rotom_starbank_accounts` MODIFY `name` varchar(32) COLLATE utf8mb4_0900_ai_ci NOT NULL;
--   (a side effect of *_ai_ci: 'Ahórros' and 'Ahorros' count as the same name).
ALTER TABLE `rotom_starbank_accounts` ADD `name_scope` char(36) DEFAULT '' NOT NULL;--> statement-breakpoint
-- Backfill: the owner's uuid for player accounts. House accounts have no link row and keep ''.
UPDATE `rotom_starbank_accounts` a INNER JOIN `rotom_starbank_user_accounts` ua ON ua.`account_id` = a.`id` SET a.`name_scope` = ua.`uuid` WHERE a.`type` IN ('MAIN','SECONDARY');--> statement-breakpoint
ALTER TABLE `rotom_starbank_accounts` ADD CONSTRAINT `starbank_accounts_scope_type_name_uq` UNIQUE(`name_scope`,`type`,`name`);--> statement-breakpoint
ALTER TABLE `rotom_starbank_accounts` DROP INDEX `starbank_accounts_type_name_uq`;--> statement-breakpoint
ALTER TABLE `rotom_users` ADD `last_seen_at` timestamp DEFAULT NULL;
