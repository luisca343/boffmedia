-- Gobierno SL8 (Servicio): new table rotom_gobierno_servicio (officers on duty; on-duty since = created_at, going off duty deletes the row).
-- APPLY AFTER 0023 (gobierno_consultas_normativa). Additive only: nothing existing is touched.
-- PRE-CHECK (must return 0 rows):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_gobierno_servicio';
-- Undo: drizzle/rollback/0024_gobierno_servicio.down.sql
CREATE TABLE `rotom_gobierno_servicio` (
	`uuid` char(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rotom_gobierno_servicio_uuid` PRIMARY KEY(`uuid`)
);
