-- 0034_pullbewear_owned: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_pb_owned: every player's record of owned Pull&Bewear garments is lost. The
-- StarBank ledger rows and the rotom_inventory delivery rows stay (money is not refunded and
-- delivered skins stay in the inventory); only the ownership record goes. Data check before running:
--   SELECT COUNT(*) FROM `rotom_pb_owned`;
-- MySQL DDL is not transactional: take a dump of rotom_pb_owned first if you want the rows back.
-- The DROP is guarded, so the file can be rerun after a partial failure.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0033 state.

DROP TABLE IF EXISTS `rotom_pb_owned`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'c5ea1ecbf6949b26b3ad88d84fec0c7ee8089529e531d1b995eb2a899898149f';
