-- 0016_starbank_favorites: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops the favorites table: every starred player of every owner is lost. Nothing else depends
-- on it; money, accounts and the recipients search are untouched.
-- MySQL DDL is not transactional: take a dump of rotom_starbank_favorites first if you want the
-- stars back. The DROP is guarded, so the file can be rerun after a partial failure.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0015 state.

DROP TABLE IF EXISTS `rotom_starbank_favorites`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'd49b3b48c79218af4a47f3f6e31ec652174f412a728f3b9d3bd50b376f0ca10b';
