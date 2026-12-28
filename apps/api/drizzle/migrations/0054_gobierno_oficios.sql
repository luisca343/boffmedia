CREATE TABLE `rotom_gobierno_oficios` (
	`uuid` char(36) NOT NULL,
	`oficio` varchar(32) NOT NULL,
	`active` boolean NOT NULL,
	`granted_by_uuid` char(36),
	`granted_at` timestamp NOT NULL DEFAULT (now()),
	`revoked_by_uuid` char(36),
	`revoked_at` timestamp,
	`applied_at` timestamp,
	CONSTRAINT `gob_oficios_pk` PRIMARY KEY(`uuid`,`oficio`)
);
--> statement-breakpoint
CREATE TABLE `rotom_gobierno_oficios_servidor` (
	`oficio` varchar(32) NOT NULL,
	`imported_at` timestamp NOT NULL DEFAULT (now()),
	`checked_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rotom_gobierno_oficios_servidor_oficio` PRIMARY KEY(`oficio`)
);
