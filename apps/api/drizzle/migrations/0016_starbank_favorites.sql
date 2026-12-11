-- Starbank «Cartera» SL5: Favoritos (S8). One new table, nothing existing touched.
-- APPLY AFTER 0015 (starbank_invite_limit_nullable). No backfill: nobody has favorites yet.
-- rotom_starbank_favorites: one row per owner + starred player; account_id is the other player's
-- MAIN account (rotom_starbank_accounts.id), so no uuid of theirs is stored. Both FKs cascade:
-- deleting the owner or the account removes the favorite.
-- MySQL DDL is not transactional: statements run in order and a failure part-way leaves the
-- earlier ones applied. To retry after a partial run, undo what landed with
-- drizzle/rollback/0016_starbank_favorites.down.sql (guarded) and rerun.
-- PRE-CHECK (must return 0 rows; the table must not exist yet):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_starbank_favorites';
-- COLLATION CHECK (owner_uuid must match rotom_users.uuid; expect char(36) and the same collation):
--   SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, COLLATION_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND COLUMN_NAME IN ('uuid', 'owner_uuid')
--      AND TABLE_NAME IN ('rotom_users', 'rotom_starbank_user_accounts');
CREATE TABLE `rotom_starbank_favorites` (
	`id` int AUTO_INCREMENT NOT NULL,
	`owner_uuid` char(36) NOT NULL,
	`account_id` int NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rotom_starbank_favorites_id` PRIMARY KEY(`id`),
	CONSTRAINT `sb_fav_owner_account_uq` UNIQUE(`owner_uuid`,`account_id`)
);
--> statement-breakpoint
ALTER TABLE `rotom_starbank_favorites` ADD CONSTRAINT `sb_fav_owner_fk` FOREIGN KEY (`owner_uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_starbank_favorites` ADD CONSTRAINT `sb_fav_account_fk` FOREIGN KEY (`account_id`) REFERENCES `rotom_starbank_accounts`(`id`) ON DELETE cascade ON UPDATE cascade;