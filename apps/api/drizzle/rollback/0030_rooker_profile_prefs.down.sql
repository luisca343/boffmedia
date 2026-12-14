-- 0030_rooker_profile_prefs: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- LOSSY: drops every player's curated Vitrina, profile pin and stored Pantalla. The profile then
-- shows the 8 newest captures again, Trinos go back to date order, and Pantalla falls back to
-- each device's localStorage (still there; the v1 key is never deleted). Data check before running:
--   SELECT SUM(vitrina IS NOT NULL), SUM(pinned_post_id IS NOT NULL), SUM(display_prefs IS NOT NULL)
--     FROM `rotom_rooker_profiles`;
--
-- Run this only after the API build that reads these columns is rolled back (every profile read
-- selects them), or those reads fail. After this, `git revert` the slice (journal + snapshot go
-- with it) and the schema is back to the 0029 state.

ALTER TABLE `rotom_rooker_profiles` DROP FOREIGN KEY `rrp_pinned_post_fk`;
ALTER TABLE `rotom_rooker_profiles` DROP COLUMN `display_prefs`;
ALTER TABLE `rotom_rooker_profiles` DROP COLUMN `pinned_post_id`;
ALTER TABLE `rotom_rooker_profiles` DROP COLUMN `vitrina`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '212a6d2d7062c8f445f5b66bb072ef2a962cca9853bf3a0b8013231153e5e17c';
