-- Pull&Bewear SL1: owned garments. One new table, nothing existing touched.
-- APPLY AFTER 0033 (rooker_post_place). No backfill: nobody owns a garment yet.
-- rotom_pb_owned: one row per player + garment, written only once paid, in the same transaction
-- as the StarBank ledger row and the rotom_inventory delivery row. The composite primary key is
-- what stops a double purchase. tx_id (StarBank transaction id) has no FK: ledger rows are never
-- deleted. Deleting the player removes their rows (cascade); deleting a giver or the inventory
-- row only nulls the link (set null).
-- MySQL DDL is not transactional: statements run in order and a failure part-way leaves the
-- earlier ones applied. To retry after a partial run, undo what landed with
-- drizzle/rollback/0034_pullbewear_owned.down.sql (guarded) and rerun.
-- PRE-CHECK (must return 0 rows; the table must not exist yet):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_pb_owned';
-- COLLATION CHECK (uuid and giver_uuid must match rotom_users.uuid; expect char(36) and the same collation):
--   SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, COLLATION_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_users' AND COLUMN_NAME = 'uuid';
CREATE TABLE `rotom_pb_owned` (
	`uuid` char(36) NOT NULL,
	`garment_id` varchar(48) NOT NULL,
	`origin` enum('compra','regalo') NOT NULL DEFAULT 'compra',
	`giver_uuid` char(36),
	`note` varchar(80),
	`price_paid` int NOT NULL DEFAULT 0,
	`tx_id` int,
	`inventory_id` int,
	`order_key` varchar(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `pb_owned_pk` PRIMARY KEY(`uuid`,`garment_id`)
);
--> statement-breakpoint
ALTER TABLE `rotom_pb_owned` ADD CONSTRAINT `pb_owned_uuid_fk` FOREIGN KEY (`uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_pb_owned` ADD CONSTRAINT `pb_owned_giver_fk` FOREIGN KEY (`giver_uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_pb_owned` ADD CONSTRAINT `pb_owned_inventory_fk` FOREIGN KEY (`inventory_id`) REFERENCES `rotom_inventory`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `pb_owned_order_idx` ON `rotom_pb_owned` (`order_key`);--> statement-breakpoint
CREATE INDEX `pb_owned_giver_idx` ON `rotom_pb_owned` (`giver_uuid`);