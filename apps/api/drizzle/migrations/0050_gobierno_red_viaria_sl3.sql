-- 0050 · Gobierno · Red viaria SL3: road catalogue and inventory assets.
-- Used by: Gobierno > Administración > Red viaria (ViariaController): roads (vias) and assets (activos).
-- Why new tables: Roads holds the network graph (nodes, segments, causes), not the administrative category,
--   owner, requested speed or the inventory. Nothing existing can hold them.
-- ALTER: rotom_gobierno_auditoria.metadata (json NULL) keeps the before/after of each write. Old rows stay NULL.
-- Additive only. Not applied anywhere yet: apply to Dev only after the owner reads this file.
-- APPLY AFTER 0049.
-- PRE-CHECK (must return 0 rows):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('rotom_gobierno_vias', 'rotom_gobierno_activos');
--   SELECT COLUMN_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_gobierno_auditoria' AND COLUMN_NAME = 'metadata';
-- Non-transactional: MySQL DDL commits implicitly. A partial run is finished by running only the missing statements.
-- Undo: drizzle/rollback/0050_gobierno_red_viaria_sl3.down.sql
CREATE TABLE `rotom_gobierno_activos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`type` enum('gantry','speedLimit','yield','guardrail','lighting','crossing','signal','directionSign','bridge','tunnel','pavement','beacon') NOT NULL,
	`segment_key` varchar(128) NOT NULL,
	`position_percent` int NOT NULL,
	`direction` enum('ab','ba') NOT NULL,
	`state` enum('operativo','danado','ausente','retirado') NOT NULL DEFAULT 'operativo',
	`sign_id` int,
	`created_by_uuid` char(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	`deleted_at` timestamp,
	CONSTRAINT `rotom_gobierno_activos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `rotom_gobierno_vias` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(10) NOT NULL,
	`name` varchar(32) NOT NULL,
	`category` enum('referencia','autopista','nacional','comarcal','rural','urbana') NOT NULL,
	`ownership` enum('gobierno','municipio','concesion') NOT NULL,
	`requested_speed` int,
	`created_by_uuid` char(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	`deleted_at` timestamp,
	CONSTRAINT `rotom_gobierno_vias_id` PRIMARY KEY(`id`),
	CONSTRAINT `gob_vias_code_uq` UNIQUE(`code`)
);
--> statement-breakpoint
ALTER TABLE `rotom_gobierno_auditoria` ADD `metadata` json;--> statement-breakpoint
ALTER TABLE `rotom_gobierno_activos` ADD CONSTRAINT `gob_activos_sign_fk` FOREIGN KEY (`sign_id`) REFERENCES `rotom_gobierno_carteles`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `gob_activos_segment_idx` ON `rotom_gobierno_activos` (`segment_key`);