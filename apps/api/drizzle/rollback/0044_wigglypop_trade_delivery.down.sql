-- 0044_wigglypop_trade_delivery: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops the five delivery columns and the seven incident columns from trade_offers. The old
-- code knows only pendiente, aceptada, rechazada: a trade past the first delivery step or
-- holding an incident cannot be represented without these columns, so finish or cancel them
-- BEFORE running this.
--
-- PRE-CHECK (must return 0 rows): trades the old code would misread.
--   SELECT id, status FROM `rotom_wigglypop_trade_offers`
--    WHERE (status = 'aceptada' AND (proposer_delivered_at IS NOT NULL OR owner_delivered_at IS NOT NULL))
--       OR status = 'revision';
--
-- Trades already `completada` or `cancelada` stay as they are (varchar, no DDL); the old code
-- shows them as an unknown status, which is harmless.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0043 state.

ALTER TABLE `rotom_wigglypop_trade_offers` DROP COLUMN `incident_resolved_at`;
ALTER TABLE `rotom_wigglypop_trade_offers` DROP COLUMN `incident_resolved_by`;
ALTER TABLE `rotom_wigglypop_trade_offers` DROP COLUMN `incident_resolution`;
ALTER TABLE `rotom_wigglypop_trade_offers` DROP COLUMN `incident_opened_at`;
ALTER TABLE `rotom_wigglypop_trade_offers` DROP COLUMN `incident_opened_by`;
ALTER TABLE `rotom_wigglypop_trade_offers` DROP COLUMN `incident_text`;
ALTER TABLE `rotom_wigglypop_trade_offers` DROP COLUMN `incident_reason`;
ALTER TABLE `rotom_wigglypop_trade_offers` DROP COLUMN `completed_at`;
ALTER TABLE `rotom_wigglypop_trade_offers` DROP COLUMN `owner_confirmed_at`;
ALTER TABLE `rotom_wigglypop_trade_offers` DROP COLUMN `proposer_confirmed_at`;
ALTER TABLE `rotom_wigglypop_trade_offers` DROP COLUMN `owner_delivered_at`;
ALTER TABLE `rotom_wigglypop_trade_offers` DROP COLUMN `proposer_delivered_at`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '843b37a60096531c69c55b6fa6aa402481bd1dc128fc8338cfac69128332df6a';
