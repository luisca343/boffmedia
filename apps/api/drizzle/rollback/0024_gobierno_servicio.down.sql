-- 0024_gobierno_servicio: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_gobierno_servicio. LOSSY only for the current on-duty list (who is on duty right
-- now); officers just toggle themselves on again. Nothing else references this table.
-- Data check before running:
--   SELECT COUNT(*) FROM `rotom_gobierno_servicio`;
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0023 state.

DROP TABLE `rotom_gobierno_servicio`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '3766349a24a1a710a25ae4bdf5f3e3f031cf24dbdb68526fac65f53b618f7c84';
