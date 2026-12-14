-- Rooker SL8 (profile): rotom_rooker_profiles gains vitrina (the curated shelf, a JSON array of up to 8 rotom_pokedex row ids in display order, no FK), pinned_post_id (the trino pinned on the profile) and display_prefs (Pantalla stored on the account, JSON). All three NULL = nothing chosen / never saved.
-- APPLY AFTER 0029 (taxi_trips). Additive only: three nullable columns and one FK (rotom_rooker_posts.id, ON DELETE set null); no existing column, index or row changes.
-- PRE-CHECK (must return 0 rows; none of the three columns may exist yet):
--   SELECT COLUMN_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_rooker_profiles'
--      AND COLUMN_NAME IN ('vitrina','pinned_post_id','display_prefs');
-- Undo: drizzle/rollback/0030_rooker_profile_prefs.down.sql
ALTER TABLE `rotom_rooker_profiles` ADD `vitrina` json;--> statement-breakpoint
ALTER TABLE `rotom_rooker_profiles` ADD `pinned_post_id` int;--> statement-breakpoint
ALTER TABLE `rotom_rooker_profiles` ADD `display_prefs` json;--> statement-breakpoint
ALTER TABLE `rotom_rooker_profiles` ADD CONSTRAINT `rrp_pinned_post_fk` FOREIGN KEY (`pinned_post_id`) REFERENCES `rotom_rooker_posts`(`id`) ON DELETE set null ON UPDATE no action;