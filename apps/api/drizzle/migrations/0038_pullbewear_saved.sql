CREATE TABLE `rotom_pb_saved` (
	`uuid` char(36) NOT NULL,
	`garment_id` varchar(48) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `pb_saved_pk` PRIMARY KEY(`uuid`,`garment_id`)
);
--> statement-breakpoint
ALTER TABLE `rotom_pb_saved` ADD CONSTRAINT `pb_saved_uuid_fk` FOREIGN KEY (`uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;