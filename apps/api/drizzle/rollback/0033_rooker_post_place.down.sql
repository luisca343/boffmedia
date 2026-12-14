-- 0033_rooker_post_place: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- LOSSY: drops every stored Lugar. Trinos that carried one stay, as plain text or empty. Uploaded
-- photos stay on disk and keep working through media_url (they are not in this column). Data check
-- before running:
--   SELECT COUNT(*) AS places FROM `rotom_rooker_posts` WHERE place IS NOT NULL;
--
-- Run this only after the API build that selects place is rolled back (every trino read selects it),
-- or those reads fail. After this, `git revert` the slice (journal + snapshot go with it) and the
-- schema is back to the 0032 state.

ALTER TABLE `rotom_rooker_posts` DROP COLUMN `place`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '7984c79ccca52fff3c1687bc2cf47430087ab4e641d5163cfdc0d8990828c8ad';
