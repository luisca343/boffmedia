-- Rooker SL3 (delete and restore): rotom_rooker_posts.deleted_at, the soft-delete marker (NULL = visible, set = deleted; the author can restore it).
-- APPLY AFTER 0024 (gobierno_servicio). Additive only: one nullable column, no existing row or index changes.
-- PRE-CHECK (must return 0 rows; the column must not exist yet):
--   SELECT COLUMN_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_rooker_posts' AND COLUMN_NAME = 'deleted_at';
-- Undo: drizzle/rollback/0025_rooker_post_deleted_at.down.sql
ALTER TABLE `rotom_rooker_posts` ADD `deleted_at` timestamp DEFAULT NULL;
