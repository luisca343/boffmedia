-- Rooker SL10 (Foto y Lugar): rotom_rooker_posts gains place (JSON, NULL): where the author stood, as {name?, dimension, x, y, z}. No FK, no index. Photos need no column: they ride in the existing media_url.
-- APPLY AFTER 0032 (taxi_trips_group). Additive only: one nullable column; no existing column, index or row changes.
-- PRE-CHECK (must return 0 rows):
--   SELECT 'place' FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_rooker_posts' AND COLUMN_NAME = 'place';
-- Undo: drizzle/rollback/0033_rooker_post_place.down.sql
ALTER TABLE `rotom_rooker_posts` ADD `place` json;