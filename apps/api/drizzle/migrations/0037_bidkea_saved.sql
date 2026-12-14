-- Bidkea slice 2: Guardados. One new table, rotom_bidkea_saved (player uuid + piece id, PK on both),
-- the pieces a player marked with the heart. No change to any existing table or row.
-- APPLY AFTER 0036 (rooker_reactions_created_idx). Additive only.
-- PRE-CHECK (must return 0 rows):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_bidkea_saved';
-- Undo: drizzle/rollback/0037_bidkea_saved.down.sql
CREATE TABLE `rotom_bidkea_saved` (
	`uuid` char(36) NOT NULL,
	`piece_id` int NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `bk_saved_pk` PRIMARY KEY(`uuid`,`piece_id`)
);
--> statement-breakpoint
ALTER TABLE `rotom_bidkea_saved` ADD CONSTRAINT `bk_saved_uuid_fk` FOREIGN KEY (`uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_bidkea_saved` ADD CONSTRAINT `bk_saved_piece_fk` FOREIGN KEY (`piece_id`) REFERENCES `rotom_bidkea_pieces`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `bk_saved_piece_idx` ON `rotom_bidkea_saved` (`piece_id`);