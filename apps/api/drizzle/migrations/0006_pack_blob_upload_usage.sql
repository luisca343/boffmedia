CREATE TABLE `pack_blob_upload_usage` (
	`user_id` int NOT NULL,
	`day` date NOT NULL,
	`size` bigint unsigned NOT NULL,
	CONSTRAINT `pbu_user_day_pk` PRIMARY KEY(`user_id`,`day`)
);
--> statement-breakpoint
ALTER TABLE `pack_blob_upload_usage` ADD CONSTRAINT `pbu_user_fk` FOREIGN KEY (`user_id`) REFERENCES `boffmedia_users`(`id`) ON DELETE cascade ON UPDATE cascade;