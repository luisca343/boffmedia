-- Wigglypop SL1: species types on listed Pokémon (type chips filter for real) + incident columns on orders.
-- APPLY AFTER 0040 (bidkea_gift_columns). Additive, all columns NULL.
-- PRE-CHECK (must return 0 rows):
--   SELECT COLUMN_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE()
--      AND ((TABLE_NAME = 'rotom_wigglypop_listing_mons' AND COLUMN_NAME IN ('type1','type2'))
--        OR (TABLE_NAME = 'rotom_wigglypop_orders' AND COLUMN_NAME LIKE 'incident_%'));
-- Undo: drizzle/rollback/0041_wigglypop_types_incidents.down.sql
ALTER TABLE `rotom_wigglypop_listing_mons` ADD `type1` varchar(16);--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_listing_mons` ADD `type2` varchar(16);--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_orders` ADD `incident_reason` enum('no_recibido','distinto','otro');--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_orders` ADD `incident_text` text;--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_orders` ADD `incident_opened_by` char(36);--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_orders` ADD `incident_opened_at` timestamp NULL;--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_orders` ADD `incident_resolution` enum('liberar','devolver');--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_orders` ADD `incident_resolved_by` char(36);--> statement-breakpoint
ALTER TABLE `rotom_wigglypop_orders` ADD `incident_resolved_at` timestamp NULL;--> statement-breakpoint
CREATE INDEX `wp_lmons_type1_idx` ON `rotom_wigglypop_listing_mons` (`type1`);--> statement-breakpoint
CREATE INDEX `wp_lmons_type2_idx` ON `rotom_wigglypop_listing_mons` (`type2`);
