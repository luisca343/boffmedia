-- 0020_pc_prefs: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_pc_prefs: every player's synced box names/themes, saved views and PC settings
-- stored on the account are lost. The browsers keep their own localStorage copy (it is never
-- deleted), so the next sign-in falls back to it. Data check before running:
--   SELECT COUNT(*) FROM `rotom_pc_prefs`;
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0019 state.

DROP TABLE `rotom_pc_prefs`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '59d49b6d29fae2c0352be875d6e68cdca31d3c41824528fe98b81926b59bb131';
