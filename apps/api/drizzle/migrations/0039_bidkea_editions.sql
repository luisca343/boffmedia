-- Bidkea slice 3: Ediciones. Two new tables: rotom_bidkea_editions (one numbered run per piece:
-- serie, tirada, window) and rotom_bidkea_edition_units (one row per issued number; PK (edition,
-- number) = no number twice, UNIQUE (edition, buyer) = one per player, UNIQUE (order_line) = one
-- unit per line). No change to any existing table or row.
-- APPLY AFTER 0038 (pullbewear_saved). Additive only.
-- PRE-CHECK (must return 0 rows):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE()
--      AND TABLE_NAME IN ('rotom_bidkea_editions', 'rotom_bidkea_edition_units');
-- Undo: drizzle/rollback/0039_bidkea_editions.down.sql
CREATE TABLE `rotom_bidkea_edition_units` (
	`edition_id` int NOT NULL,
	`number` int NOT NULL,
	`buyer_uuid` char(36) NOT NULL,
	`order_line_id` int NOT NULL,
	CONSTRAINT `bk_units_pk` PRIMARY KEY(`edition_id`,`number`),
	CONSTRAINT `bk_units_edition_buyer_uq` UNIQUE(`edition_id`,`buyer_uuid`),
	CONSTRAINT `bk_units_line_uq` UNIQUE(`order_line_id`)
);
--> statement-breakpoint
CREATE TABLE `rotom_bidkea_editions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`piece_id` int NOT NULL,
	`serie` varchar(40) NOT NULL,
	`tirada` int NOT NULL,
	`starts_at` timestamp NOT NULL,
	`ends_at` timestamp NOT NULL,
	CONSTRAINT `rotom_bidkea_editions_id` PRIMARY KEY(`id`),
	CONSTRAINT `bk_editions_piece_uq` UNIQUE(`piece_id`)
);
--> statement-breakpoint
ALTER TABLE `rotom_bidkea_edition_units` ADD CONSTRAINT `bk_units_edition_fk` FOREIGN KEY (`edition_id`) REFERENCES `rotom_bidkea_editions`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rotom_bidkea_edition_units` ADD CONSTRAINT `bk_units_buyer_fk` FOREIGN KEY (`buyer_uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_bidkea_edition_units` ADD CONSTRAINT `bk_units_line_fk` FOREIGN KEY (`order_line_id`) REFERENCES `rotom_bidkea_order_lines`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rotom_bidkea_editions` ADD CONSTRAINT `bk_editions_piece_fk` FOREIGN KEY (`piece_id`) REFERENCES `rotom_bidkea_pieces`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `bk_units_buyer_idx` ON `rotom_bidkea_edition_units` (`buyer_uuid`);