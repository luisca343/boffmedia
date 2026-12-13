-- Gobierno SL5 (Consultas, Normativa): new tables rotom_gobierno_consultas, rotom_gobierno_consulta_votos,
-- rotom_gobierno_normativa, and new nullable column rotom_gobierno_multas.article.
-- APPLY AFTER 0022 (gobierno_avistamientos). Additive only: existing rows are untouched (article is NULL on old fines).
-- PRE-CHECK (must return 0 rows):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE()
--      AND TABLE_NAME IN ('rotom_gobierno_consultas','rotom_gobierno_consulta_votos','rotom_gobierno_normativa');
--   SELECT COLUMN_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_gobierno_multas' AND COLUMN_NAME = 'article';
-- Undo: drizzle/rollback/0023_gobierno_consultas_normativa.down.sql
CREATE TABLE `rotom_gobierno_consulta_votos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`consulta_id` int NOT NULL,
	`voter_uuid` char(36) NOT NULL,
	`choice` tinyint NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rotom_gobierno_consulta_votos_id` PRIMARY KEY(`id`),
	CONSTRAINT `gob_cvotos_consulta_voter_uq` UNIQUE(`consulta_id`,`voter_uuid`)
);
--> statement-breakpoint
CREATE TABLE `rotom_gobierno_consultas` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(16) NOT NULL,
	`question` varchar(200) NOT NULL,
	`context` text NOT NULL,
	`options` json NOT NULL,
	`status` enum('open','closed') NOT NULL DEFAULT 'open',
	`expires_at` timestamp NOT NULL,
	`created_by_uuid` char(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rotom_gobierno_consultas_id` PRIMARY KEY(`id`),
	CONSTRAINT `rotom_gobierno_consultas_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `rotom_gobierno_normativa` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title_number` int NOT NULL,
	`title_name` varchar(120) NOT NULL,
	`number` varchar(8) NOT NULL,
	`name` varchar(120) NOT NULL,
	`text` text NOT NULL,
	`sanction` varchar(64),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rotom_gobierno_normativa_id` PRIMARY KEY(`id`),
	CONSTRAINT `gob_normativa_number_uq` UNIQUE(`number`)
);
--> statement-breakpoint
ALTER TABLE `rotom_gobierno_multas` ADD `article` varchar(8);--> statement-breakpoint
ALTER TABLE `rotom_gobierno_consulta_votos` ADD CONSTRAINT `gob_cvotos_consulta_fk` FOREIGN KEY (`consulta_id`) REFERENCES `rotom_gobierno_consultas`(`id`) ON DELETE cascade ON UPDATE cascade;