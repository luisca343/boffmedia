-- Notas Rotulador SL5 (templates): new table rotom_note_templates (own templates, per player, never shared).
-- APPLY AFTER 0017 (notas_share). No existing table changes.
-- PRE-CHECK (must return 0 rows; the table must not exist yet):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_note_templates';
-- Undo: drizzle/rollback/0018_note_templates.down.sql
CREATE TABLE `rotom_note_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`uuid` char(36) NOT NULL,
	`name` varchar(255) NOT NULL,
	`content` text NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rotom_note_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `rotom_note_templates` ADD CONSTRAINT `rotom_note_templates_uuid_rotom_users_uuid_fk` FOREIGN KEY (`uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `rotom_note_templates_uuid_idx` ON `rotom_note_templates` (`uuid`);