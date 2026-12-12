-- SmartRotom PC SL8 (account sync): new table rotom_pc_prefs (box names/themes, saved views and settings per player).
-- APPLY AFTER 0019 (note_captures). No existing table changes.
-- PRE-CHECK (must return 0 rows; the table must not exist yet):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_pc_prefs';
-- Undo: drizzle/rollback/0020_pc_prefs.down.sql
CREATE TABLE `rotom_pc_prefs` (
	`uuid` char(36) NOT NULL,
	`box_meta` json NOT NULL DEFAULT ('[]'),
	`saved_views` json NOT NULL DEFAULT ('[]'),
	`settings` json NOT NULL DEFAULT ('{}'),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rotom_pc_prefs_uuid` PRIMARY KEY(`uuid`)
);
--> statement-breakpoint
ALTER TABLE `rotom_pc_prefs` ADD CONSTRAINT `rotom_pc_prefs_uuid_fk` FOREIGN KEY (`uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;