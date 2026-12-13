-- Gobierno SL3 (Se busca): new table rotom_gobierno_avistamientos (citizen sightings of a wanted person).
-- APPLY AFTER 0021 (gobierno_caso_notas). Additive only: no existing table or row is touched.
-- PRE-CHECK (must return 0 rows):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_gobierno_avistamientos';
-- Undo: drizzle/rollback/0022_gobierno_avistamientos.down.sql
CREATE TABLE `rotom_gobierno_avistamientos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(16) NOT NULL,
	`buscado_id` int NOT NULL,
	`reporter_uuid` char(36) NOT NULL,
	`place` varchar(128) NOT NULL,
	`text` text NOT NULL,
	`status` enum('pending','confirmed','discarded') NOT NULL DEFAULT 'pending',
	`resolved_by_uuid` char(36),
	`resolution` varchar(255),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rotom_gobierno_avistamientos_id` PRIMARY KEY(`id`),
	CONSTRAINT `rotom_gobierno_avistamientos_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
ALTER TABLE `rotom_gobierno_avistamientos` ADD CONSTRAINT `gob_avist_buscado_fk` FOREIGN KEY (`buscado_id`) REFERENCES `rotom_gobierno_buscados`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `gob_avist_buscado_idx` ON `rotom_gobierno_avistamientos` (`buscado_id`);