-- Wigglypop SL4: offer expiry + counter-offers (offers.expires_at, counter_amount, countered_at) and the (listing_id, amount) bids index that findTopBid and the atomic bid read.
-- APPLY AFTER 0042 (wigglypop_reviews_per_seller). Additive, all new columns NULL; no data update (legacy offers expire at created_at + 48 h on read).
-- PRE-CHECK (must return 0 rows):
--   SELECT COLUMN_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_wigglypop_offers'
--      AND COLUMN_NAME IN ('expires_at','counter_amount','countered_at');
-- Undo: drizzle/rollback/0043_wigglypop_offers_bids.down.sql
ALTER TABLE `rotom_wigglypop_offers` ADD `expires_at` timestamp NULL;--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_offers` ADD `counter_amount` bigint;--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_offers` ADD `countered_at` timestamp NULL;--> statement-breakpoint
CREATE INDEX `wp_bids_listing_amount_idx` ON `rotom_wigglypop_bids` (`listing_id`,`amount`);
