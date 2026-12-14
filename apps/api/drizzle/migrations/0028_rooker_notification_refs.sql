-- Rooker SL7 (notifications): rotom_rooker_notification_refs, one row per Rooker notification saying what it is ABOUT (kind reaction | retrino | reply | follow | mention, the player who caused it, the trino). rotom_notifications stays the source of truth for the bell (title/body/link); this table lets the Rooker inbox group, filter by kind and dedupe in SQL. Notifications written before this migration simply have no ref row and read as legacy.
-- APPLY AFTER 0027 (rooker_blocks). Additive only: one new table, three FKs (rotom_notifications.id, rotom_users.uuid, rotom_rooker_posts.id, all cascade/cascade), one index. No existing table, column or index changes.
-- PRE-CHECK (must return 0 rows; the table must not exist yet):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_rooker_notification_refs';
-- Undo: drizzle/rollback/0028_rooker_notification_refs.down.sql
CREATE TABLE `rotom_rooker_notification_refs` (
	`notification_id` int NOT NULL,
	`kind` enum('reaction','retrino','reply','follow','mention') NOT NULL,
	`actor_uuid` char(36) NOT NULL,
	`post_id` int,
	CONSTRAINT `rotom_rooker_notification_refs_notification_id` PRIMARY KEY(`notification_id`)
);
--> statement-breakpoint
ALTER TABLE `rotom_rooker_notification_refs` ADD CONSTRAINT `rrnr_notification_fk` FOREIGN KEY (`notification_id`) REFERENCES `rotom_notifications`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_rooker_notification_refs` ADD CONSTRAINT `rrnr_actor_fk` FOREIGN KEY (`actor_uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_rooker_notification_refs` ADD CONSTRAINT `rrnr_post_fk` FOREIGN KEY (`post_id`) REFERENCES `rotom_rooker_posts`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `rrnr_lookup_idx` ON `rotom_rooker_notification_refs` (`actor_uuid`,`kind`,`post_id`);