-- Taxi SL3 (Bonotaxi): new table rotom_taxi_trips (one row per trip; the StarBank ledger stays the money truth).
-- APPLY AFTER 0028 (rooker_notification_refs). No existing table changes.
-- PRE-CHECK (must return 0 rows; the table must not exist yet):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_taxi_trips';
-- Undo: drizzle/rollback/0029_taxi_trips.down.sql
CREATE TABLE `rotom_taxi_trips` (
	`id` int AUTO_INCREMENT NOT NULL,
	`uuid` char(36) NOT NULL,
	`stop_id` varchar(64) NOT NULL,
	`distance` int NOT NULL DEFAULT 0,
	`full_fare` int NOT NULL DEFAULT 0,
	`charged` int NOT NULL DEFAULT 0,
	`kind` enum('paid','free','legacy') NOT NULL,
	`transaction_id` int DEFAULT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rotom_taxi_trips_id` PRIMARY KEY(`id`),
	CONSTRAINT `rotom_taxi_trips_transaction_uq` UNIQUE(`transaction_id`)
);
--> statement-breakpoint
ALTER TABLE `rotom_taxi_trips` ADD CONSTRAINT `rotom_taxi_trips_uuid_fk` FOREIGN KEY (`uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_taxi_trips` ADD CONSTRAINT `rotom_taxi_trips_transaction_fk` FOREIGN KEY (`transaction_id`) REFERENCES `rotom_starbank_transactions`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `rotom_taxi_trips_uuid_created_idx` ON `rotom_taxi_trips` (`uuid`,`created_at`);