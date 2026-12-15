-- Wigglypop SL5: trade hand delivery (a delivered and a confirmed timestamp per side, plus completed_at) and the seven incident_* columns on trade_offers, same shape and enums as orders in 0041.
-- APPLY AFTER 0043 (wigglypop_offers_bids). Additive, all columns NULL; no data update (legacy 'aceptada' trades keep NULL delivery columns and simply show the delivery steps).
-- PRE-CHECK (must return 0 rows):
--   SELECT COLUMN_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_wigglypop_trade_offers'
--      AND (COLUMN_NAME LIKE 'incident_%' OR COLUMN_NAME IN ('proposer_delivered_at','owner_delivered_at','proposer_confirmed_at','owner_confirmed_at','completed_at'));
-- Undo: drizzle/rollback/0044_wigglypop_trade_delivery.down.sql
ALTER TABLE `rotom_wigglypop_trade_offers` ADD `proposer_delivered_at` timestamp NULL;--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_trade_offers` ADD `owner_delivered_at` timestamp NULL;--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_trade_offers` ADD `proposer_confirmed_at` timestamp NULL;--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_trade_offers` ADD `owner_confirmed_at` timestamp NULL;--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_trade_offers` ADD `completed_at` timestamp NULL;--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_trade_offers` ADD `incident_reason` enum('no_recibido','distinto','otro');--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_trade_offers` ADD `incident_text` text;--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_trade_offers` ADD `incident_opened_by` char(36);--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_trade_offers` ADD `incident_opened_at` timestamp NULL;--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_trade_offers` ADD `incident_resolution` enum('liberar','devolver');--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_trade_offers` ADD `incident_resolved_by` char(36);--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_trade_offers` ADD `incident_resolved_at` timestamp NULL;
