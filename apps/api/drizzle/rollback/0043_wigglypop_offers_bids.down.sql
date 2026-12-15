-- 0043_wigglypop_offers_bids: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops the bids index and the three offer columns. The status values contraoferta, retirada and
-- caducada only exist for the new code: the old code knows none of them, so those rows are mapped
-- back to rechazada BEFORE the columns go (a countered offer has no meaning without counter_amount).
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0042 state.

UPDATE `rotom_wigglypop_offers` SET `status` = 'rechazada' WHERE `status` IN ('contraoferta', 'retirada', 'caducada');
DROP INDEX `wp_bids_listing_amount_idx` ON `rotom_wigglypop_bids`;
ALTER TABLE `rotom_wigglypop_offers` DROP COLUMN `countered_at`;
ALTER TABLE `rotom_wigglypop_offers` DROP COLUMN `counter_amount`;
ALTER TABLE `rotom_wigglypop_offers` DROP COLUMN `expires_at`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'fdd10eb9962b373f840d205088e9d0e38bf1cdddf1e56c3fb4421164da4265ba';
