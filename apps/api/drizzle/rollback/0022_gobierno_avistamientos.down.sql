-- 0022_gobierno_avistamientos: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_gobierno_avistamientos: every citizen sighting report (place, text, who
-- confirmed or discarded it) is lost. Bounty payments are NOT affected: who was paid derives
-- from the buscado's payout transaction in StarBank, which stays.
-- Data check before running:
--   SELECT COUNT(*) FROM `rotom_gobierno_avistamientos`;
--   SELECT `status`, COUNT(*) FROM `rotom_gobierno_avistamientos` GROUP BY `status`;
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0021 state.

DROP TABLE `rotom_gobierno_avistamientos`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'ae9e223744a9e2803efadc4589bad71e33da763bf6931b638100762c78797439';
