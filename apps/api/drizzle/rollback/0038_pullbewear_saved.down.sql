-- 0038_pullbewear_saved: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_pb_saved: every player's list of saved Pull&Bewear garments is lost. Nothing else
-- depends on it (no money, no ownership, no deliveries). Data check before running:
--   SELECT COUNT(*) FROM `rotom_pb_saved`;
-- MySQL DDL is not transactional: take a dump of rotom_pb_saved first if you want the rows back.
-- The DROP is guarded, so the file can be rerun after a partial failure.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0037 state.

DROP TABLE IF EXISTS `rotom_pb_saved`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '0d6ac134ce7fb766cd55c5b8d03c37c4c025266e492503a9bc399220bf812042';
