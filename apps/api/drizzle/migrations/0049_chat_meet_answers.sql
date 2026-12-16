-- ChatApp SL6: Quedada answers. One new table, rotom_chat_meet_answers, one row per (Quedada message, player).
-- Used by: the Voy / No puedo buttons on a Quedada card (SL6). Purely additive; no existing table is touched.
-- Both FKs cascade: deleting the Quedada message or the player removes their answers.
-- APPLY AFTER 0048 (chat_member_roles).
-- Non-transactional: MySQL DDL commits implicitly. A partial run is finished by running only the missing statements
-- (if the table exists, skip the CREATE TABLE and run the remaining ones; check information_schema.TABLE_CONSTRAINTS for rcma_*).
-- PRE-CHECK (must return 0 rows):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_chat_meet_answers';
-- Undo: drizzle/rollback/0049_chat_meet_answers.down.sql
CREATE TABLE `rotom_chat_meet_answers` (
	`message_id` int NOT NULL,
	`uuid` char(36) NOT NULL,
	`answer` enum('yes','no') NOT NULL,
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rcma_pk` PRIMARY KEY(`message_id`,`uuid`)
);
--> statement-breakpoint
ALTER TABLE `rotom_chat_meet_answers` ADD CONSTRAINT `rcma_message_fk` FOREIGN KEY (`message_id`) REFERENCES `rotom_chat_messages`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_chat_meet_answers` ADD CONSTRAINT `rcma_uuid_fk` FOREIGN KEY (`uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;