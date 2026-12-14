-- 0027_rooker_blocks: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_rooker_blocks. LOSSY: every mute and block anyone set on Rooker is lost, so
-- muted and blocked players reappear in every feed, search and thread, and a blocked player
-- can follow, react to and reply to the blocker again. The follows removed when a block was
-- set are NOT restored. Data check before running:
--   SELECT kind, COUNT(*) FROM `rotom_rooker_blocks` GROUP BY kind;
--
-- Run this only after the API build that reads the table is rolled back, or those reads fail.
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0026 state.

DROP TABLE `rotom_rooker_blocks`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'fc47af7c85378b71e9b9ad6fc8039355fd4297051ce340e91ec143883d12743b';
