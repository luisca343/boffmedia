-- Notas Rotulador SL6 (Bandeja): new table rotom_note_captures (quick captures per player, never shared).
-- APPLY AFTER 0018 (note_templates). No existing table changes.
-- PRE-CHECK (must return 0 rows; the table must not exist yet):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_note_captures';
-- Undo: drizzle/rollback/0019_note_captures.down.sql
CREATE TABLE `rotom_note_captures` (
	`id` int AUTO_INCREMENT NOT NULL,
	`uuid` char(36) NOT NULL,
	`text` varchar(2000) NOT NULL,
	`source` enum('web','juego') NOT NULL DEFAULT 'web',
	`x` int,
	`y` int,
	`z` int,
	`dimension` varchar(64),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rotom_note_captures_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `rotom_note_captures` ADD CONSTRAINT `rotom_note_captures_uuid_rotom_users_uuid_fk` FOREIGN KEY (`uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `rotom_note_captures_uuid_created_idx` ON `rotom_note_captures` (`uuid`,`created_at`);