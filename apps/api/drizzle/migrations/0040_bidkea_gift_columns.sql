-- Bidkea slice 4: Regalar. rotom_bidkea_orders gains two nullable columns: recipient_uuid (who
-- receives a gift; their rotom_inventory rows carry this uuid) and note (the sender's note, at
-- most 80 characters). Existing orders keep NULL in both: they are purchases for the buyer.
-- APPLY AFTER 0039 (bidkea_editions). Additive only: no row is rewritten, no index, no FK.
-- PRE-CHECK (must return 0 rows):
--   SELECT COLUMN_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_bidkea_orders'
--      AND COLUMN_NAME IN ('recipient_uuid', 'note');
-- Undo: drizzle/rollback/0040_bidkea_gift_columns.down.sql
ALTER TABLE `rotom_bidkea_orders` ADD `recipient_uuid` char(36) DEFAULT NULL;--> statement-breakpoint
ALTER TABLE `rotom_bidkea_orders` ADD `note` varchar(80) DEFAULT NULL;
