-- 0041_wigglypop_types_incidents: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops the species types on rotom_wigglypop_listing_mons (type1, type2 and their indexes) and the
-- seven incident_* columns on rotom_wigglypop_orders. The types can be rebuilt with
-- `pnpm --filter api backfill:wigglypop-types` once the columns are back; the incident text,
-- reason and resolution of every order are lost.
--
-- PRE-CHECK (must return 0): an order in revision with an open incident would lose the reason an
-- admin needs to resolve it. Resolve those first.
--   SELECT COUNT(*) FROM `rotom_wigglypop_orders`
--    WHERE `status` = 'revision' AND `incident_opened_at` IS NOT NULL;
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0040 state.

DROP INDEX `wp_lmons_type2_idx` ON `rotom_wigglypop_listing_mons`;
DROP INDEX `wp_lmons_type1_idx` ON `rotom_wigglypop_listing_mons`;
ALTER TABLE `rotom_wigglypop_listing_mons` DROP COLUMN `type2`, DROP COLUMN `type1`;
ALTER TABLE `rotom_wigglypop_orders` DROP COLUMN `incident_resolved_at`, DROP COLUMN `incident_resolved_by`, DROP COLUMN `incident_resolution`, DROP COLUMN `incident_opened_at`, DROP COLUMN `incident_opened_by`, DROP COLUMN `incident_text`, DROP COLUMN `incident_reason`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'cef95170e6eb79929b23296829e1fb1515152a114e238ddb8432197dccd0b361';
