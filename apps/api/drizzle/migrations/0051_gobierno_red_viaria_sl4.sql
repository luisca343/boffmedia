-- 0051 · Gobierno · Red viaria SL4: incidents (incidencias), works (obras) and the work history.
-- Used by: Gobierno > Administración > Red viaria (IncidenciasController): reports, dedupe, works and transitions.
-- Why new tables: rotom_gobierno_expedientes requires a subject person and a department; these are infrastructure
--   records. Roads has no equivalent (its Works are construction blocks, not administrative works).
-- No effect on the road network: closures and cuts are only recorded («pendiente de aplicar»).
-- Additive only. Not applied anywhere yet: apply to Dev only after the owner reads this file.
-- APPLY AFTER 0050 (incidents reference rotom_gobierno_activos, created by 0050).
-- PRE-CHECK (must return 0 rows):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE()
--      AND TABLE_NAME IN ('rotom_gobierno_incidencias', 'rotom_gobierno_obras', 'rotom_gobierno_obra_historial');
-- Non-transactional: MySQL DDL commits implicitly. A partial run is finished by running only the missing statements.
-- Undo: drizzle/rollback/0051_gobierno_red_viaria_sl4.down.sql
CREATE TABLE `rotom_gobierno_incidencias` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(120) NOT NULL,
	`priority` enum('urgente','alta','normal') NOT NULL DEFAULT 'normal',
	`segment_key` varchar(128) NOT NULL,
	`asset_id` int,
	`anomaly` enum('danado','ausente'),
	`description` text NOT NULL,
	`evidence_text` varchar(500),
	`evidence_url` varchar(512),
	`cut_confirmed` boolean NOT NULL DEFAULT false,
	`state` enum('pendiente','en_revision','resuelta') NOT NULL DEFAULT 'pendiente',
	`open_key` varchar(64),
	`created_by_uuid` char(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `rotom_gobierno_incidencias_id` PRIMARY KEY(`id`),
	CONSTRAINT `gob_incidencias_open_uq` UNIQUE(`open_key`)
);
--> statement-breakpoint
CREATE TABLE `rotom_gobierno_obra_historial` (
	`id` int AUTO_INCREMENT NOT NULL,
	`work_id` int NOT NULL,
	`actor_uuid` char(36) NOT NULL,
	`from_state` enum('programada','en_curso','en_pausa','finalizada','cancelada'),
	`to_state` enum('programada','en_curso','en_pausa','finalizada','cancelada') NOT NULL,
	`reason` varchar(500),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rotom_gobierno_obra_historial_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `rotom_gobierno_obras` (
	`id` int AUTO_INCREMENT NOT NULL,
	`action` varchar(120) NOT NULL,
	`segment_key` varchar(128) NOT NULL,
	`origin` enum('manual','issue') NOT NULL,
	`incident_id` int,
	`planned_start` datetime NOT NULL,
	`planned_end` datetime NOT NULL,
	`reason` varchar(500) NOT NULL,
	`closes_road` boolean NOT NULL DEFAULT false,
	`closure_direction` enum('both','ab','ba'),
	`state` enum('programada','en_curso','en_pausa','finalizada','cancelada') NOT NULL DEFAULT 'programada',
	`open_issue_key` varchar(32),
	`created_by_uuid` char(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `rotom_gobierno_obras_id` PRIMARY KEY(`id`),
	CONSTRAINT `gob_obras_open_issue_uq` UNIQUE(`open_issue_key`)
);
--> statement-breakpoint
ALTER TABLE `rotom_gobierno_incidencias` ADD CONSTRAINT `gob_incidencias_asset_fk` FOREIGN KEY (`asset_id`) REFERENCES `rotom_gobierno_activos`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rotom_gobierno_obra_historial` ADD CONSTRAINT `gob_obra_hist_work_fk` FOREIGN KEY (`work_id`) REFERENCES `rotom_gobierno_obras`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rotom_gobierno_obras` ADD CONSTRAINT `gob_obras_incident_fk` FOREIGN KEY (`incident_id`) REFERENCES `rotom_gobierno_incidencias`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `gob_incidencias_segment_idx` ON `rotom_gobierno_incidencias` (`segment_key`);--> statement-breakpoint
CREATE INDEX `gob_obra_hist_work_idx` ON `rotom_gobierno_obra_historial` (`work_id`);--> statement-breakpoint
CREATE INDEX `gob_obras_segment_idx` ON `rotom_gobierno_obras` (`segment_key`);