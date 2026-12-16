-- ChatApp SL3: player blocks. One new table, rotom_chat_blocks, one row per (blocker, blocked).
-- Used by: the block dialog, the DM composer notice and Ajustes' blocked list (SL3). Purely additive; no existing table is touched.
-- Both FKs cascade on rotom_users.uuid, so deleting a player removes every block they gave or received.
-- APPLY AFTER 0046 (chat_reply_edit).
-- Non-transactional: MySQL DDL commits implicitly. A partial run is finished by running only the missing statements
-- (if the table exists, skip the CREATE TABLE and run the remaining ones; check information_schema.TABLE_CONSTRAINTS for rcb_*).
-- PRE-CHECK (must return 0 rows):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_chat_blocks';
-- Undo: drizzle/rollback/0047_chat_blocks.down.sql
CREATE TABLE `rotom_chat_blocks` (
	`blocker_uuid` char(36) NOT NULL,
	`blocked_uuid` char(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rcb_pk` PRIMARY KEY(`blocker_uuid`,`blocked_uuid`)
);
--> statement-breakpoint
ALTER TABLE `rotom_chat_blocks` ADD CONSTRAINT `rcb_blocker_fk` FOREIGN KEY (`blocker_uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_chat_blocks` ADD CONSTRAINT `rcb_blocked_fk` FOREIGN KEY (`blocked_uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `rcb_blocked_idx` ON `rotom_chat_blocks` (`blocked_uuid`);