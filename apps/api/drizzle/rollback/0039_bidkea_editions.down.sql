-- 0039_bidkea_editions: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_bidkea_edition_units and rotom_bidkea_editions: every issued edition number is
-- lost (the paid orders, their lines, the StarBank rows and the delivery rows are not touched;
-- a delivered piece keeps the name it was given in game). Data check before running:
--   SELECT COUNT(*) FROM `rotom_bidkea_edition_units`;
-- Dump both tables first if you want the numbers back. The DROPs are guarded, so the file can be
-- rerun. Units go first: they reference the editions.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0038 state.

DROP TABLE IF EXISTS `rotom_bidkea_edition_units`;
DROP TABLE IF EXISTS `rotom_bidkea_editions`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'fc81ec3f2626235b969794a6bddd1b223b2196cbd95451dd3701455a26b45618';
