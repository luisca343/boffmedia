-- Wigglypop SL6: saved searches («Lo busco»). One new table; owner-keyed, FK to rotom_users, cascade.
-- APPLY AFTER 0044 (wigglypop_trade_delivery). Additive: no existing table or row is touched.
-- PRE-CHECK (must return 0 rows):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_wigglypop_saved_searches';
-- Undo: drizzle/rollback/0045_wigglypop_saved_searches.down.sql
CREATE TABLE `rotom_wigglypop_saved_searches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`uuid` char(36) NOT NULL,
	`name` varchar(40) NOT NULL,
	`criteria` json NOT NULL,
	`alerts` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`last_notified_at` timestamp NULL,
	CONSTRAINT `rotom_wigglypop_saved_searches_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_saved_searches` ADD CONSTRAINT `wp_saved_user_fk` FOREIGN KEY (`uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `wp_saved_user_idx` ON `rotom_wigglypop_saved_searches` (`uuid`);