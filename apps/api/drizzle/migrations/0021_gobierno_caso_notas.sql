-- Gobierno SL2 (Trámites): new table rotom_gobierno_caso_notas (case notes) + nullable rotom_gobierno_multas.expires_at (fine due date).
-- APPLY AFTER 0020 (pc_prefs). expires_at is nullable with no default: existing fines stay NULL and are never overdue; no data is rewritten.
-- PRE-CHECK (first query must return 0 rows, second must return 0 rows):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_gobierno_caso_notas';
--   SELECT COLUMN_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_gobierno_multas' AND COLUMN_NAME = 'expires_at';
-- Undo: drizzle/rollback/0021_gobierno_caso_notas.down.sql
CREATE TABLE `rotom_gobierno_caso_notas` (
	`id` int AUTO_INCREMENT NOT NULL,
	`case_kind` enum('denuncia','multa','apelacion','subasta','buscado','expediente') NOT NULL,
	`case_id` int NOT NULL,
	`author_uuid` char(36) NOT NULL,
	`text` text NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rotom_gobierno_caso_notas_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `rotom_gobierno_multas` ADD `expires_at` timestamp;--> statement-breakpoint
CREATE INDEX `gob_notas_case_idx` ON `rotom_gobierno_caso_notas` (`case_kind`,`case_id`);