-- Rooker SL9 (Citar y Encuestas): rotom_rooker_posts gains quote_id (the trino a trino quotes, self-FK, ON DELETE set null); new tables rotom_rooker_polls (one poll per trino: options JSON, expires_at) and rotom_rooker_poll_votes (one final vote per player and poll, composite PK).
-- APPLY AFTER 0030 (rooker_profile_prefs). Additive only: one nullable column, two new tables, four FKs; no existing column, index or row changes.
-- PRE-CHECK (must return 0 rows; none of these may exist yet):
--   SELECT 'quote_id' FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_rooker_posts' AND COLUMN_NAME = 'quote_id'
--   UNION ALL SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('rotom_rooker_polls','rotom_rooker_poll_votes');
-- Undo: drizzle/rollback/0031_rooker_quotes_polls.down.sql
CREATE TABLE `rotom_rooker_poll_votes` (
	`post_id` int NOT NULL,
	`uuid` char(36) NOT NULL,
	`option_index` int NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rotom_rooker_poll_votes_post_id_uuid_pk` PRIMARY KEY(`post_id`,`uuid`)
);
--> statement-breakpoint
CREATE TABLE `rotom_rooker_polls` (
	`post_id` int NOT NULL,
	`options` json NOT NULL,
	`expires_at` timestamp NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rotom_rooker_polls_post_id` PRIMARY KEY(`post_id`)
);
--> statement-breakpoint
ALTER TABLE `rotom_rooker_posts` ADD `quote_id` int;--> statement-breakpoint
ALTER TABLE `rotom_rooker_poll_votes` ADD CONSTRAINT `rrpv_poll_fk` FOREIGN KEY (`post_id`) REFERENCES `rotom_rooker_polls`(`post_id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_rooker_poll_votes` ADD CONSTRAINT `rrpv_uuid_fk` FOREIGN KEY (`uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_rooker_polls` ADD CONSTRAINT `rrpoll_post_fk` FOREIGN KEY (`post_id`) REFERENCES `rotom_rooker_posts`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_rooker_posts` ADD CONSTRAINT `rrp_quote_fk` FOREIGN KEY (`quote_id`) REFERENCES `rotom_rooker_posts`(`id`) ON DELETE set null ON UPDATE no action;