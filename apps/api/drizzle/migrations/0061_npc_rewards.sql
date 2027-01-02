CREATE TABLE `reward_deliveries` (
	`clave` varchar(140) NOT NULL,
	`premio` varchar(68) NOT NULL,
	`posicion` int NOT NULL,
	`estado` varchar(16) NOT NULL,
	`servidor` char(36) NOT NULL,
	`uuid` char(36) NOT NULL,
	`mision` varchar(64) NOT NULL,
	`periodo` char(11),
	`version` int NOT NULL,
	`huella` char(64) NOT NULL,
	`regla` text NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `reward_deliveries_servidor_clave_premio_pk` PRIMARY KEY(`servidor`,`clave`,`premio`)
);
--> statement-breakpoint
CREATE TABLE `rotom_user_app_unlocks` (
	`uuid` char(36) NOT NULL,
	`app_id` int NOT NULL,
	`origen` varchar(24) NOT NULL,
	`entrega` varchar(140),
	`motivo` varchar(255),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rotom_user_app_unlocks_uuid_app_id_pk` PRIMARY KEY(`uuid`,`app_id`)
);
--> statement-breakpoint
ALTER TABLE `rotom_apps` ADD `clave` varchar(64);--> statement-breakpoint
ALTER TABLE `rotom_notifications` ADD `clave` char(64);--> statement-breakpoint
ALTER TABLE `rotom_apps` ADD CONSTRAINT `rotom_apps_clave_unique` UNIQUE(`clave`);--> statement-breakpoint
ALTER TABLE `rotom_notifications` ADD CONSTRAINT `rotom_notifications_clave_unique` UNIQUE(`clave`);--> statement-breakpoint
ALTER TABLE `rotom_user_app_unlocks` ADD CONSTRAINT `rotom_user_app_unlocks_uuid_rotom_users_uuid_fk` FOREIGN KEY (`uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_user_app_unlocks` ADD CONSTRAINT `rotom_user_app_unlocks_app_id_rotom_apps_id_fk` FOREIGN KEY (`app_id`) REFERENCES `rotom_apps`(`id`) ON DELETE restrict ON UPDATE cascade;