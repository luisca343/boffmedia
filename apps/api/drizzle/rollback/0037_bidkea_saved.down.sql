-- 0037_bidkea_saved: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_bidkea_saved: every player's Guardados list is lost (no money, order or delivery
-- row is touched). Data check before running:
--   SELECT COUNT(*) FROM `rotom_bidkea_saved`;
-- Dump the table first if you want the rows back. The DROP is guarded, so the file can be rerun.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0036 state.

DROP TABLE IF EXISTS `rotom_bidkea_saved`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '0375d955af3e50493c12ede06ba9de52d49e8519b0da4440f1e009b1b18f1f25';
