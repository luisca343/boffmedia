-- 0036_rooker_reactions_created_idx: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Not lossy: drops one secondary index; no data changes. «Lo más sonado hoy» keeps working, only slower.
-- After this, `git revert` the commit (journal + snapshot go with it) and the schema is back to the 0035 state.

DROP INDEX `rotom_rooker_reactions_created_idx` ON `rotom_rooker_reactions`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '170a00ce48b8c8180c878a8bc649f8f75922f4f7e726c4e49f64a2a8741b1025';
