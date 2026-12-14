-- 0025_rooker_post_deleted_at: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_rooker_posts.deleted_at. LOSSY in one way: every trino that was deleted (deleted_at
-- set) loses its marker and REAPPEARS in feeds, profiles, search and bookmarks, replies included.
-- Decide first whether those trinos should come back. Data check before running:
--   SELECT COUNT(*) FROM `rotom_rooker_posts` WHERE `deleted_at` IS NOT NULL;
-- To keep them gone, hard-delete those rows BEFORE running this file.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0024 state.

ALTER TABLE `rotom_rooker_posts` DROP COLUMN `deleted_at`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'e550dd5f751ed84972741c22e2c90b76b659a6067ce4a165ebc75089871f7d2d';
